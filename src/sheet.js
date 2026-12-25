// The rows of the merged sheet, written the same way by the build and in the page.
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SIDES = ["", "a", "b", "a b"];

export const sheetRows = ({ rows, states }, name) => states[name].map((i) => {
  const { key, place, kind, by, asked, cells } = rows[i];
  // As in a spreadsheet, a text runs over the empty cells that follow it.
  const next = cells.findIndex((cell, k) => k && (cell.rivals || cell.text));
  const wide = next < 0 ? cells.length : next;
  const tds = [cells[0], ...cells.slice(wide)].map(({ text, rivals, by = 0 }, k) => (rivals
    ? `<td class="torn"><span class="a">${escape(rivals[0])}</span><span class="b">${escape(rivals[1])}</span></td>`
    : `<td class="${SIDES[by]}"${!k && wide > 1 ? ` colspan="${wide}"` : ""}>${escape(text)}</td>`)).join("");
  return `<tr data-key="${key}" class="${kind}${asked ? " asked" : ""}"><th scope="row" class="${SIDES[by]}">${place || ""}</th>${tds}</tr>`;
}).join("");
