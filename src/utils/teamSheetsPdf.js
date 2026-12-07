import { getImagePath } from "./dataTransformUtils";

// "Team Squads" PDF: every team's squad as a small table, six tables to an
// A4 page (2 across, 3 down), made to be shared with the teams.

export const TEAMS_PER_PAGE = 6;

// A4 portrait, in mm
const PAGE = { w: 210, h: 297, margin: 10 };
const HEADER_H = 17; // auction name + subtitle
const FOOTER_H = 6;
const GAP = { x: 6, y: 5 };
const COLS = 2;
const ROWS = 3;
const CELL = {
  w: (PAGE.w - PAGE.margin * 2 - GAP.x * (COLS - 1)) / COLS,
  h:
    (PAGE.h - PAGE.margin * 2 - HEADER_H - FOOTER_H - GAP.y * (ROWS - 1)) /
    ROWS,
};
const TITLE_H = 14; // team name band
const HEAD_H = 5.5; // column headings
const TOTAL_H = 6.5; // spent / left line
const MAX_ROW_H = 6.3;
const MAX_FONT = 10.5;
const PT_TO_MM = 0.3528;

const NAVY = [26, 58, 82];
const GOLD = [255, 193, 7];
const GREY = [107, 114, 128];

const num = (v) => Number(v) || 0;
const money = (v) => num(v).toLocaleString("en-IN");

/**
 * The PDF's built-in fonts only cover Latin-1, so swap the common "smart"
 * punctuation for plain characters and drop anything else it can't draw.
 */
export const pdfSafeText = (value) =>
  String(value ?? "")
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u20B9/g, "Rs.")
    .replace(/[\u00A0\u2000-\u200B\u202F]/g, " ")
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x20-\x7E\u00A1-\u00FF]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Squad of every team, ready to print. Teams keep their order; players are
 * sorted by group (auction order), then price (high to low), then name.
 * A player belongs to the team in `soldTo`, the same rule the rest of the
 * results page uses.
 */
export const buildTeamSheets = (teams = [], players = [], groups = []) => {
  const groupInfo = new Map(
    groups.map((g, index) => [
      String(g.id),
      { name: g.group_name || "", order: num(g.order) || index + 1 },
    ]),
  );
  const fallback = { name: "", order: Number.MAX_SAFE_INTEGER };

  return teams.map((team) => {
    const squad = players
      .filter((p) => p.soldTo != null && String(p.soldTo) === String(team.id))
      .map((p) => {
        const group = groupInfo.get(String(p.group_id)) || fallback;
        return {
          id: p.id,
          name: p.player_name || "",
          group: group.name,
          groupOrder: group.order,
          price: num(p.soldPrice),
        };
      })
      .sort(
        (a, b) =>
          a.groupOrder - b.groupOrder ||
          b.price - a.price ||
          a.name.localeCompare(b.name),
      );

    return {
      teamId: team.id,
      teamName: team.team_name || "",
      ownerName: team.owner_name || "",
      teamLogo: team.team_logo || null,
      players: squad,
      spent: squad.reduce((sum, p) => sum + p.price, 0),
      remaining: num(team.budget_remaining),
    };
  });
};

/** Largest font size (pt) at which `text` fits in `width` mm, and the text
 *  to draw: shortened with "..." only if it still doesn't fit at `min`. */
const fitText = (doc, text, width, max, min) => {
  let size = max;
  doc.setFontSize(size);
  while (size > min && doc.getTextWidth(text) > width) {
    size -= 0.25;
    doc.setFontSize(size);
  }
  let out = text;
  if (doc.getTextWidth(out) > width) {
    while (out.length > 1 && doc.getTextWidth(`${out}...`) > width) {
      out = out.slice(0, -1).trimEnd();
    }
    out = `${out}...`;
  }
  return { size, text: out };
};

const drawLogo = (doc, sheet, logo, x, y, size) => {
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, size, size, 1.2, 1.2, "F");
  if (logo) {
    try {
      const pad = 0.6;
      doc.addImage(
        logo.dataUrl,
        logo.format,
        x + pad,
        y + pad,
        size - pad * 2,
        size - pad * 2,
        undefined,
        "FAST",
      );
      return;
    } catch {
      // fall through to the initial
    }
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...NAVY);
  doc.text(
    pdfSafeText(sheet.teamName).charAt(0).toUpperCase(),
    x + size / 2,
    y + size / 2,
    { align: "center", baseline: "middle" },
  );
};

const drawTeam = (doc, sheet, logo, x, y) => {
  const { w } = CELL;
  const pad = 2;

  // Team name band
  doc.setFillColor(...NAVY);
  doc.roundedRect(x, y, w, TITLE_H, 1.5, 1.5, "F");
  doc.rect(x, y + TITLE_H - 2, w, 2, "F"); // square off the bottom corners
  doc.setFillColor(...GOLD);
  doc.rect(x, y + TITLE_H - 0.8, w, 0.8, "F");

  const logoSize = TITLE_H - 3.4;
  drawLogo(doc, sheet, logo, x + pad, y + 1.3, logoSize);

  const textX = x + pad + logoSize + 2.5;
  const textW = w - (textX - x) - pad;
  const owner = pdfSafeText(sheet.ownerName);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  const name = fitText(doc, pdfSafeText(sheet.teamName), textW, 13, 8);
  doc.setFontSize(name.size);
  doc.text(name.text, textX, y + (owner ? 5.9 : 7.6), { baseline: "middle" });
  if (owner) {
    doc.setFont("helvetica", "normal");
    const own = fitText(doc, owner, textW, 7.5, 6.5);
    doc.setFontSize(own.size);
    doc.setTextColor(220, 228, 236);
    doc.text(own.text, textX, y + 10.4, { baseline: "middle" });
  }

  // Column positions
  const colNo = x + pad;
  const colName = x + pad + 5.5;
  const colPriceRight = x + w - pad;
  const colGroupCenter = x + w - pad - 22 - 6;
  const nameW = colGroupCenter - 7 - colName;

  // Column headings
  let cy = y + TITLE_H;
  doc.setFillColor(238, 241, 245);
  doc.rect(x, cy, w, HEAD_H, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...GREY);
  const headY = cy + HEAD_H / 2;
  doc.text("#", colNo, headY, { baseline: "middle" });
  doc.text("PLAYER", colName, headY, { baseline: "middle" });
  doc.text("GROUP", colGroupCenter, headY, {
    align: "center",
    baseline: "middle",
  });
  doc.text("PRICE (Rs.)", colPriceRight, headY, {
    align: "right",
    baseline: "middle",
  });
  cy += HEAD_H;

  // Player rows: as tall as fits, never taller than MAX_ROW_H
  const bodyH = CELL.h - TITLE_H - HEAD_H - TOTAL_H;
  const count = sheet.players.length;
  const rowH = Math.min(MAX_ROW_H, bodyH / Math.max(count, 1));
  const font = Math.min(MAX_FONT, (rowH * 0.6) / PT_TO_MM);

  if (count === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(...GREY);
    doc.text("No players yet", x + w / 2, cy + bodyH / 2, {
      align: "center",
      baseline: "middle",
    });
  }

  sheet.players.forEach((player, i) => {
    const rowY = cy + i * rowH;
    if (i % 2 === 1) {
      doc.setFillColor(248, 249, 250);
      doc.rect(x, rowY, w, rowH, "F");
    }
    const mid = rowY + rowH / 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(font * 0.8);
    doc.setTextColor(...GREY);
    doc.text(String(i + 1), colNo, mid, { baseline: "middle" });

    doc.setTextColor(26, 26, 26);
    const fitted = fitText(
      doc,
      pdfSafeText(player.name),
      nameW,
      font,
      Math.min(font, 7.5),
    );
    doc.setFontSize(fitted.size);
    doc.text(fitted.text, colName, mid, { baseline: "middle" });

    doc.setFontSize(font);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...NAVY);
    doc.text(pdfSafeText(player.group) || "-", colGroupCenter, mid, {
      align: "center",
      baseline: "middle",
    });
    doc.setTextColor(26, 26, 26);
    doc.text(money(player.price), colPriceRight, mid, {
      align: "right",
      baseline: "middle",
    });
  });

  // Totals line, pinned to the bottom of the card
  const totalY = y + CELL.h - TOTAL_H;
  doc.setFillColor(238, 241, 245);
  doc.rect(x, totalY, w, TOTAL_H, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...NAVY);
  const totalMid = totalY + TOTAL_H / 2;
  doc.text(
    `${count} player${count === 1 ? "" : "s"}   |   Left: Rs. ${money(sheet.remaining)}`,
    colNo,
    totalMid,
    { baseline: "middle" },
  );
  doc.text(`Spent: Rs. ${money(sheet.spent)}`, colPriceRight, totalMid, {
    align: "right",
    baseline: "middle",
  });

  // Card outline
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, CELL.h, 1.5, 1.5, "S");
};

const drawPageChrome = (doc, meta, page, pages) => {
  const { margin } = PAGE;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...NAVY);
  const title = fitText(
    doc,
    pdfSafeText(meta.auctionName) || "Cricket Auction",
    PAGE.w - margin * 2 - 45,
    18,
    11,
  );
  doc.setFontSize(title.size);
  doc.text(title.text, margin, margin + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GREY);
  doc.text("Team Squads", margin, margin + 12);
  if (meta.dateLabel) {
    doc.text(pdfSafeText(meta.dateLabel), PAGE.w - margin, margin + 6, {
      align: "right",
    });
  }
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.8);
  doc.line(margin, margin + HEADER_H - 2.5, PAGE.w - margin, margin + HEADER_H - 2.5);

  doc.setFontSize(8);
  doc.setTextColor(...GREY);
  doc.text(`Page ${page} of ${pages}`, PAGE.w - margin, PAGE.h - margin, {
    align: "right",
  });
  doc.text(
    `${meta.teamCount} team${meta.teamCount === 1 ? "" : "s"}`,
    margin,
    PAGE.h - margin,
  );
};

/**
 * Draw the sheets into a jsPDF document (A4 portrait, mm).
 * `logos` maps teamId -> { dataUrl, format } for teams whose logo loaded.
 */
export const renderTeamSheets = (doc, sheets, meta = {}, logos = new Map()) => {
  const pages = Math.max(1, Math.ceil(sheets.length / TEAMS_PER_PAGE));
  const fullMeta = { ...meta, teamCount: sheets.length };
  for (let page = 0; page < pages; page++) {
    if (page > 0) doc.addPage();
    drawPageChrome(doc, fullMeta, page + 1, pages);
    sheets
      .slice(page * TEAMS_PER_PAGE, (page + 1) * TEAMS_PER_PAGE)
      .forEach((sheet, i) => {
        const x = PAGE.margin + (i % COLS) * (CELL.w + GAP.x);
        const y =
          PAGE.margin + HEADER_H + Math.floor(i / COLS) * (CELL.h + GAP.y);
        drawTeam(doc, sheet, logos.get(String(sheet.teamId)), x, y);
      });
  }
  return doc;
};

/** Load a team logo and shrink it, so twelve logos don't bloat the PDF. */
const loadLogoInBrowser = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const side = 240;
        const canvas = document.createElement("canvas");
        canvas.width = side;
        canvas.height = side;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, side, side);
        const scale = Math.min(side / img.width, side / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
        resolve({ dataUrl: canvas.toDataURL("image/jpeg", 0.9), format: "JPEG" });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

const formatDate = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

/**
 * Build the Team Squads PDF. `jsPDF` is passed in so the heavy PDF library
 * stays lazily loaded by the caller. Returns the document (not yet saved).
 */
export const createTeamSheetsPdf = async ({
  jsPDF,
  auctionData,
  teams,
  players,
  groups,
  loadLogo = loadLogoInBrowser,
}) => {
  const sheets = buildTeamSheets(teams, players, groups);
  const logos = new Map();
  await Promise.all(
    sheets.map(async (sheet) => {
      const src = getImagePath("team-logo", sheet.teamLogo);
      if (!src) return;
      try {
        const logo = await loadLogo(src);
        if (logo) logos.set(String(sheet.teamId), logo);
      } catch {
        // a missing logo just shows the team's initial
      }
    }),
  );
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  return renderTeamSheets(
    doc,
    sheets,
    {
      auctionName: auctionData?.name,
      dateLabel: formatDate(auctionData?.date),
    },
    logos,
  );
};
