import { DOMParser as PMDOMParser } from 'prosemirror-model';
import { describe, expect, it } from 'vitest';
import { parseHtml, serializeHtml } from '../src/document';
import { schema } from '../src/schema';

/** Mirrors the browser clipboard path: schema parsing without the storage sanitizer. */
function parseClipboard(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return serializeHtml(PMDOMParser.fromSchema(schema).parse(parsed.body));
}

const WORD_HTML = `
<html xmlns:o="urn:schemas-microsoft-com:office:office">
  <head>
    <meta charset="utf-8" />
    <style>p.MsoNormal { margin: 0; font-family: Calibri; }</style>
  </head>
  <body>
    <p class="MsoNormal">
      <span style="font-weight: bold">Bold</span> and
      <span style="font-style: italic">italic</span> and
      <span style="text-decoration: underline">underlined</span> and
      <span style="text-decoration: line-through">struck</span>.
    </p>
    <p class="MsoNormal"><o:p>&nbsp;</o:p></p>
  </body>
</html>`;

const GOOGLE_DOCS_HTML = `
<meta charset="utf-8" />
<b style="font-weight: normal" id="docs-internal-guid-1234">
  <p dir="ltr">
    <span style="font-weight: 700">Bold</span><span style="font-weight: 400"> normal</span>
    <span style="font-style: italic"> italic</span>
  </p>
</b>`;

describe('paste fixtures', () => {
  it('converts Word inline font styles to marks', () => {
    expect(parseClipboard(WORD_HTML)).toBe(
      '<p><strong>Bold</strong> and <em>italic</em> and <u>underlined</u> and <s>struck</s>.</p><p>&nbsp;</p>',
    );
  });

  it('ignores the Google Docs normal-weight wrapper around pasted documents', () => {
    expect(parseClipboard(GOOGLE_DOCS_HTML)).toBe(
      '<p><strong>Bold</strong> normal <em>italic</em></p>',
    );
  });

  it('drops scripts, event handlers and unsafe URLs', () => {
    const html = `
      <p onclick="steal()">Safe</p>
      <script>alert(1)</script>
      <a href="javascript:alert(1)">bad link</a>
      <a href="https://example.com" target="_blank" rel="noopener">good link</a>
      <img src="javascript:alert(1)" onerror="steal()" alt="bad" />`;

    const result = parseClipboard(html);

    expect(result).not.toContain('script');
    expect(result).not.toContain('javascript:');
    expect(result).not.toContain('onclick');
    expect(result).not.toContain('onerror');
    expect(result).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener">good link</a>',
    );
    expect(result).toContain('bad link');
    expect(result).not.toContain('<img');
  });

  it('keeps tables and lists from pasted HTML', () => {
    const html =
      '<table><tbody><tr><td><p>Cell</p></td></tr></tbody></table><ul><li><p>One</p></li><li><p>Two</p></li></ul>';

    expect(parseClipboard(html)).toBe(html);
  });

  it('normalizes Excel table cells into paragraphs', () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office">
        <body>
          <table border="0" cellpadding="0" cellspacing="0" width="160"
            style="border-collapse:collapse;table-layout:fixed;width:120pt">
            <col width="80" span="2" style="width:60pt" />
            <tr height="20" style="height:15.0pt">
              <td height="20" class="xl65" width="80" style="height:15.0pt;width:60pt">Name</td>
              <td class="xl65" width="80" style="width:60pt">Age</td>
            </tr>
            <tr height="20">
              <td height="20" class="xl65">Ada</td>
              <td class="xl65" align="right">36</td>
            </tr>
          </table>
        </body>
      </html>`;

    expect(parseClipboard(html)).toBe(
      '<table><tbody><tr><td><p>Name</p></td><td><p>Age</p></td></tr><tr><td><p>Ada</p></td><td><p>36</p></td></tr></tbody></table>',
    );
  });

  it('unwraps the Google Sheets HTML origin element', () => {
    const html = `
      <google-sheets-html-origin>
        <style type="text/css"><!--td {border: 1px solid #ccc;} br {mso-data-placement:same-cell;}--></style>
        <table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0" cellpadding="0" dir="ltr" border="1"
          style="table-layout:fixed;font-size:10pt;font-family:Arial;width:0px">
          <colgroup><col width="100" /><col width="100" /></colgroup>
          <tbody>
            <tr style="height:21px">
              <td data-sheets-value='{"1":2,"2":"Name"}' style="padding:2px 3px">Name</td>
              <td data-sheets-value='{"1":2,"2":"Notes"}' style="padding:2px 3px">Notes</td>
            </tr>
            <tr style="height:21px">
              <td data-sheets-value='{"1":2,"2":"Ada"}' style="padding:2px 3px">Ada</td>
              <td style="padding:2px 3px">First line<br />Second line</td>
            </tr>
          </tbody>
        </table>
      </google-sheets-html-origin>`;

    expect(parseClipboard(html)).toBe(
      '<table><tbody><tr><td><p>Name</p></td><td><p>Notes</p></td></tr><tr><td><p>Ada</p></td><td><p>First line<br>Second line</p></td></tr></tbody></table>',
    );
  });

  it('normalizes a Word table into clean cells', () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office">
        <body>
          <table class="MsoTableGrid" border="1" cellspacing="0" cellpadding="0"
            style="border-collapse:collapse;mso-yfti-tbllook:1184">
            <tr style="mso-yfti-irow:0;mso-yfti-firstrow:yes">
              <td width="149" valign="top" style="width:111.8pt;border:solid windowtext 1.0pt;padding:0cm 5.4pt">
                <p class="MsoNormal"><b><span style="font-size:11pt">Name<o:p></o:p></span></b></p>
              </td>
              <td width="149" valign="top" style="width:111.8pt;border:solid windowtext 1.0pt;padding:0cm 5.4pt">
                <p class="MsoNormal"><b><span style="font-size:11pt">Score<o:p></o:p></span></b></p>
              </td>
            </tr>
            <tr style="mso-yfti-irow:1;mso-yfti-lastrow:yes">
              <td width="149" valign="top" style="width:111.8pt;border:solid windowtext 1.0pt;padding:0cm 5.4pt">
                <p class="MsoNormal"><span style="font-size:11pt">Ada<o:p></o:p></span></p>
              </td>
              <td width="149" valign="top" style="width:111.8pt;border:solid windowtext 1.0pt;padding:0cm 5.4pt">
                <p class="MsoNormal"><span style="font-size:11pt">36<o:p></o:p></span></p>
              </td>
            </tr>
          </table>
        </body>
      </html>`;

    expect(parseClipboard(html)).toBe(
      '<table><tbody><tr><td><p><strong>Name</strong></p></td><td><p><strong>Score</strong></p></td></tr><tr><td><p>Ada</p></td><td><p>36</p></td></tr></tbody></table>',
    );
  });

  it('normalizes a Google Docs table', () => {
    const html = `
      <meta charset="utf-8" />
      <b style="font-weight:normal" id="docs-internal-guid-table">
        <table style="border:none;border-collapse:collapse">
          <colgroup>
            <col width="120" /><col width="120" />
          </colgroup>
          <tbody>
            <tr style="height:0pt">
              <td style="border-left:solid #000000 1pt;border-right:solid #000000 1pt;border-bottom:solid #000000 1pt;padding:5pt 5pt 5pt 5pt;vertical-align:top">
                <p dir="ltr"><span style="font-weight:700">Task</span></p>
              </td>
              <td style="border-left:solid #000000 1pt;border-right:solid #000000 1pt;border-bottom:solid #000000 1pt;padding:5pt 5pt 5pt 5pt;vertical-align:top">
                <p dir="ltr"><span style="font-weight:700">Owner</span></p>
              </td>
            </tr>
            <tr style="height:0pt">
              <td style="border-left:solid #000000 1pt;border-right:solid #000000 1pt;border-bottom:solid #000000 1pt;padding:5pt 5pt 5pt 5pt;vertical-align:top">
                <p dir="ltr"><span>Ship it</span></p>
              </td>
              <td style="border-left:solid #000000 1pt;border-right:solid #000000 1pt;border-bottom:solid #000000 1pt;padding:5pt 5pt 5pt 5pt;vertical-align:top">
                <p dir="ltr"><span>Ada</span></p>
              </td>
            </tr>
          </tbody>
        </table>
      </b>`;

    expect(parseClipboard(html)).toBe(
      '<table><tbody><tr><td><p><strong>Task</strong></p></td><td><p><strong>Owner</strong></p></td></tr><tr><td><p>Ship it</p></td><td><p>Ada</p></td></tr></tbody></table>',
    );
  });

  it('normalizes a Notion table', () => {
    const html = `
      <meta charset="utf-8" />
      <table id="abc123" style="border-collapse:collapse;border:1px solid rgb(227,226,224)">
        <colgroup><col style="width:180px" /><col style="width:180px" /></colgroup>
        <tbody>
          <tr>
            <td style="border:1px solid rgb(227,226,224);padding:7px 9px;vertical-align:top">
              <p>Project</p>
            </td>
            <td style="border:1px solid rgb(227,226,224);padding:7px 9px;vertical-align:top">
              <p>Status</p>
            </td>
          </tr>
          <tr>
            <td style="border:1px solid rgb(227,226,224);padding:7px 9px;vertical-align:top">
              <p>Editor</p>
            </td>
            <td style="border:1px solid rgb(227,226,224);padding:7px 9px;vertical-align:top">
              <p>Active</p>
            </td>
          </tr>
        </tbody>
      </table>`;

    expect(parseClipboard(html)).toBe(
      '<table><tbody><tr><td><p>Project</p></td><td><p>Status</p></td></tr><tr><td><p>Editor</p></td><td><p>Active</p></td></tr></tbody></table>',
    );
  });

  it('preserves header cells and spans in hand-written tables', () => {
    const html =
      '<table><thead><tr><th><p>Group</p></th><th colspan="2"><p>Score</p></th></tr></thead><tbody><tr><td rowspan="2"><p>Ada</p></td><td><p>Math</p></td><td><p>10</p></td></tr><tr><td><p>Art</p></td><td><p>12</p></td></tr></tbody></table>';

    expect(parseClipboard(html)).toBe(
      '<table><tbody><tr><th><p>Group</p></th><th colspan="2"><p>Score</p></th></tr><tr><td rowspan="2"><p>Ada</p></td><td><p>Math</p></td><td><p>10</p></td></tr><tr><td><p>Art</p></td><td><p>12</p></td></tr></tbody></table>',
    );
  });

  it('keeps Tedditor block and task attributes from stored HTML', () => {
    const html =
      '<p data-td-spacing="lg" data-td-align="center">Centered</p><ul data-td-task-list="true"><li data-td-checked="true"><p>Done</p></li></ul>';

    expect(parseClipboard(html)).toBe(html);
  });

  it('strips inline styles on the setHTML path', () => {
    expect(serializeHtml(parseHtml('<p style="font-weight:bold">Bold</p>'))).toBe('<p>Bold</p>');
  });
});
