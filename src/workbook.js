import {
  ZipWriter,
  Uint8ArrayWriter,
  Uint8ArrayReader,
  TextReader,
} from "@zip.js/zip.js";
const options = { useWebWorkers: false, level: 0 };
const sheetNS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const link = (kind, target) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`;
function cell(v) {
  if (Number.isFinite(v)) return "<c><v>" + v + "</v></c>";
  // Literal strings, including formula-looking customer input and phone numbers.
  const text = String(v ?? "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return (
    '<c t="inlineStr"><is><t xml:space="preserve">' + text + "</t></is></c>"
  );
}
export async function encryptedReport(rows, password, mask) {
  const book = new ZipWriter(new Uint8ArrayWriter(), options);
  const add = (path, text) => book.add(path, new TextReader(text));
  await add(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  );
  await add("_rels/.rels", link("officeDocument", "xl/workbook.xml"));
  await add(
    "xl/workbook.xml",
    `<workbook xmlns="${sheetNS}" xmlns:r="${rel}"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  );
  await add(
    "xl/_rels/workbook.xml.rels",
    link("worksheet", "worksheets/sheet1.xml"),
  );
  const privateFields = new Set([
    "Customer",
    "Email",
    "Phone",
    "City",
    "State",
    "UPI reference",
    "Tracking",
    "Notes",
    "Vendor",
  ]);
  const body = rows
    .map(
      (row, i) =>
        "<row>" +
        row
          .map((v, j) =>
            cell(mask && i && privateFields.has(rows[0][j]) ? "Restricted" : v),
          )
          .join("") +
        "</row>",
    )
    .join("");
  await add(
    "xl/worksheets/sheet1.xml",
    `<worksheet xmlns="${sheetNS}"><cols><col min="1" max="32" width="22" customWidth="1"/></cols><sheetData>${body}</sheetData><sheetProtection sheet="1" objects="1" scenarios="1"/></worksheet>`,
  );
  const zip = new ZipWriter(new Uint8ArrayWriter(), options);
  await zip.add("report.xlsx", new Uint8ArrayReader(await book.close()), {
    password,
    encryptionStrength: 3,
  });
  return zip.close();
}
