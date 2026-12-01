import { DEFAULT_TIME_ZONE, formatInTimeZone, parseInTimeZone } from "./time.js";

function columnToNumber(letters) {
  let value = 0;
  for (const character of letters) {
    value = value * 26 + (character.charCodeAt(0) - 64);
  }
  return value;
}

function numberToColumn(value) {
  let result = "";
  let number = value;
  while (number > 0) {
    const remainder = (number - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    number = Math.floor((number - 1) / 26);
  }
  return result;
}

function parseA1(a1) {
  const match = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(String(a1).replace(/\$/g, "").toUpperCase());
  if (!match) throw new Error(`FakeRange: unsupported A1 notation "${a1}"`);

  const firstColumn = columnToNumber(match[1]);
  const firstRow = Number(match[2]);
  const lastColumn = match[3] ? columnToNumber(match[3]) : firstColumn;
  const lastRow = match[4] ? Number(match[4]) : firstRow;

  return {
    row: Math.min(firstRow, lastRow),
    col: Math.min(firstColumn, lastColumn),
    numRows: Math.abs(lastRow - firstRow) + 1,
    numCols: Math.abs(lastColumn - firstColumn) + 1
  };
}

export class FakeDataValidationBuilder {
  constructor() {
    this.criteria = null;
    this.allowInvalid = null;
  }

  requireValueInList(values, showDropdown) {
    this.criteria = { type: "list", values: Array.from(values), showDropdown: !!showDropdown };
    return this;
  }

  requireNumberBetween(min, max) {
    this.criteria = { type: "numberBetween", min, max };
    return this;
  }

  requireDate() {
    this.criteria = { type: "date" };
    return this;
  }

  setAllowInvalid(allowInvalid) {
    this.allowInvalid = !!allowInvalid;
    return this;
  }

  build() {
    return { criteria: this.criteria, allowInvalid: this.allowInvalid };
  }
}

export class FakeChartBuilder {
  constructor(sheet) {
    this.sheet = sheet;
    this.type = null;
    this.ranges = [];
    this.numHeaders = null;
    this.options = {};
    this.position = null;
  }

  setChartType(type) {
    this.type = type;
    return this;
  }

  addRange(range) {
    this.ranges.push(range);
    return this;
  }

  setNumHeaders(count) {
    this.numHeaders = count;
    return this;
  }

  setOption(key, value) {
    if (typeof key === "object" && key !== null) {
      Object.assign(this.options, key);
    } else {
      this.options[key] = value;
    }
    return this;
  }

  setPosition(row, column, offsetX, offsetY) {
    this.position = { row, column, offsetX, offsetY };
    return this;
  }

  build() {
    return {
      sheet: this.sheet,
      type: this.type,
      ranges: this.ranges.slice(),
      numHeaders: this.numHeaders,
      options: Object.assign({}, this.options),
      position: this.position
    };
  }
}

export class FakeRange {
  constructor(sheet, row, col, numRows = 1, numCols = 1) {
    this.sheet = sheet;
    this.row = row;
    this.col = col;
    this.numRows = numRows;
    this.numCols = numCols;
  }

  getValues() {
    return this.sheet._read(this.row, this.col, this.numRows, this.numCols);
  }

  setValues(values) {
    if (!Array.isArray(values) || values.length !== this.numRows) {
      throw new Error(
        `FakeRange.setValues: expected ${this.numRows} rows for ${this.getA1Notation()}, got ${Array.isArray(values) ? values.length : typeof values}`
      );
    }
    values.forEach((row, index) => {
      if (!Array.isArray(row) || row.length !== this.numCols) {
        throw new Error(
          `FakeRange.setValues: expected ${this.numCols} columns on row ${index + 1} for ${this.getA1Notation()}, got ${Array.isArray(row) ? row.length : typeof row}`
        );
      }
    });

    this.sheet._write(this.row, this.col, values);
    return this;
  }

  getValue() {
    return this.sheet._read(this.row, this.col, 1, 1)[0][0];
  }

  setValue(value) {
    this.sheet._write(this.row, this.col, [[value]]);
    return this;
  }

  clear() {
    this.sheet._clearValues(this.row, this.col, this.numRows, this.numCols);
    this.sheet._clearValidations(this.row, this.col, this.numRows, this.numCols);
    return this;
  }

  clearContent() {
    this.sheet._clearValues(this.row, this.col, this.numRows, this.numCols);
    return this;
  }

  clearDataValidations() {
    this.sheet._clearValidations(this.row, this.col, this.numRows, this.numCols);
    return this;
  }

  setDataValidation(validation) {
    this.sheet._setValidation(this.row, this.col, this.numRows, this.numCols, validation);
    return this;
  }

  setBackground() {
    return this;
  }

  setBorder() {
    return this;
  }

  setNumberFormat() {
    return this;
  }

  setFontWeight() {
    return this;
  }

  setFontStyle() {
    return this;
  }

  setHorizontalAlignment() {
    return this;
  }

  getA1Notation() {
    const first = `${numberToColumn(this.col)}${this.row}`;
    if (this.numRows === 1 && this.numCols === 1) return first;
    return `${first}:${numberToColumn(this.col + this.numCols - 1)}${this.row + this.numRows - 1}`;
  }

  getRow() {
    return this.row;
  }

  getColumn() {
    return this.col;
  }

  getLastRow() {
    return this.row + this.numRows - 1;
  }

  getLastColumn() {
    return this.col + this.numCols - 1;
  }

  getSheet() {
    return this.sheet;
  }
}

export class FakeSheet {
  constructor(name, parent) {
    this.name = name;
    this.parent = parent;
    this.grid = [];
    this.charts = [];
    this.validations = [];
    this.activeRange = null;
    this.frozenRows = 0;
    this.frozenColumns = 0;
    this.columnWidths = {};
    this.maxRows = 1000;
    this.maxColumns = 26;
  }

  _ensureCell(row, col) {
    while (this.grid.length < row) this.grid.push([]);
    const targetRow = this.grid[row - 1];
    while (targetRow.length < col) targetRow.push("");
  }

  _read(row, col, numRows, numCols) {
    const values = [];
    for (let r = 0; r < numRows; r++) {
      const rowValues = [];
      for (let c = 0; c < numCols; c++) {
        const sourceRow = this.grid[row - 1 + r];
        const value = sourceRow ? sourceRow[col - 1 + c] : undefined;
        rowValues.push(value === undefined || value === null ? "" : value);
      }
      values.push(rowValues);
    }
    return values;
  }

  _write(row, col, values) {
    values.forEach((rowValues, rowOffset) => {
      rowValues.forEach((value, colOffset) => {
        const targetRow = row + rowOffset;
        const targetCol = col + colOffset;
        this._ensureCell(targetRow, targetCol);
        this.grid[targetRow - 1][targetCol - 1] = value;
      });
    });
  }

  _clearValues(row, col, numRows, numCols) {
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const targetRow = this.grid[row - 1 + r];
        if (targetRow && targetRow[col - 1 + c] !== undefined) {
          targetRow[col - 1 + c] = "";
        }
      }
    }
  }

  _setValidation(row, col, numRows, numCols, validation) {
    this.validations.push({ row, col, numRows, numCols, validation });
  }

  _clearValidations(row, col, numRows, numCols) {
    this.validations = this.validations.filter((entry) => {
      const overlaps =
        entry.row < row + numRows &&
        entry.row + entry.numRows > row &&
        entry.col < col + numCols &&
        entry.col + entry.numCols > col;
      return !overlaps;
    });
  }

  getRange(...args) {
    if (typeof args[0] === "string") {
      const parsed = parseA1(args[0]);
      return new FakeRange(this, parsed.row, parsed.col, parsed.numRows, parsed.numCols);
    }

    const [row, col, numRows = 1, numCols = 1] = args;
    return new FakeRange(this, row, col, numRows, numCols);
  }

  getLastRow() {
    for (let rowIndex = this.grid.length; rowIndex >= 1; rowIndex--) {
      const row = this.grid[rowIndex - 1] || [];
      if (row.some((value) => value !== "" && value !== null && value !== undefined)) {
        return rowIndex;
      }
    }
    return 0;
  }

  getLastColumn() {
    let lastColumn = 0;
    for (const row of this.grid) {
      for (let columnIndex = row.length; columnIndex >= 1; columnIndex--) {
        const value = row[columnIndex - 1];
        if (value !== "" && value !== null && value !== undefined) {
          lastColumn = Math.max(lastColumn, columnIndex);
          break;
        }
      }
    }
    return lastColumn;
  }

  getMaxRows() {
    return this.maxRows;
  }

  getMaxColumns() {
    return this.maxColumns;
  }

  getColumnWidth(column) {
    return this.columnWidths[column] || 100;
  }

  setColumnWidth(column, width) {
    this.columnWidths[column] = width;
    return this;
  }

  autoResizeColumns() {
    return this;
  }

  clear() {
    this.grid = [];
    this.charts = [];
    this.validations = [];
    this.activeRange = null;
    return this;
  }

  getName() {
    return this.name;
  }

  getParent() {
    return this.parent;
  }

  getIndex() {
    return this.parent.getSheets().indexOf(this) + 1;
  }

  setFrozenRows(count) {
    this.frozenRows = count;
    return this;
  }

  getFrozenRows() {
    return this.frozenRows;
  }

  setFrozenColumns(count) {
    this.frozenColumns = count;
    return this;
  }

  getFrozenColumns() {
    return this.frozenColumns;
  }

  newChart() {
    return new FakeChartBuilder(this);
  }

  insertChart(chart) {
    this.charts.push(chart);
    return this;
  }

  getCharts() {
    return this.charts.slice();
  }

  removeChart(chart) {
    this.charts = this.charts.filter((entry) => entry !== chart);
    return this;
  }

  setActiveRange(range) {
    this.activeRange = range;
    return range;
  }

  getActiveRange() {
    return this.activeRange;
  }
}

export class FakeSpreadsheet {
  constructor(timeZone = DEFAULT_TIME_ZONE) {
    this.timeZone = timeZone;
    this.sheets = [];
    this.activeSheet = null;
  }

  getSheetByName(name) {
    return this.sheets.find((sheet) => sheet.getName() === name) || null;
  }

  insertSheet(name, index) {
    if (this.getSheetByName(name)) {
      throw new Error(`FakeSpreadsheet.insertSheet: sheet "${name}" already exists`);
    }

    const sheet = new FakeSheet(name, this);
    if (index === undefined) {
      this.sheets.push(sheet);
    } else {
      this.sheets.splice(index, 0, sheet);
    }

    if (!this.activeSheet) this.activeSheet = sheet;
    return sheet;
  }

  deleteSheet(sheet) {
    const index = this.sheets.indexOf(sheet);
    if (index === -1) throw new Error("FakeSpreadsheet.deleteSheet: sheet not found");
    this.sheets.splice(index, 1);
    if (this.activeSheet === sheet) this.activeSheet = this.sheets[0] || null;
  }

  getSheets() {
    return this.sheets.slice();
  }

  getActiveSheet() {
    return this.activeSheet;
  }

  setActiveSheet(sheet) {
    if (!this.sheets.includes(sheet)) throw new Error("FakeSpreadsheet.setActiveSheet: sheet not found");
    this.activeSheet = sheet;
  }

  getActiveRange() {
    return this.activeSheet ? this.activeSheet.getActiveRange() : null;
  }

  moveActiveSheet(position) {
    if (!this.activeSheet) return;
    const currentIndex = this.sheets.indexOf(this.activeSheet);
    this.sheets.splice(currentIndex, 1);
    this.sheets.splice(position - 1, 0, this.activeSheet);
  }

  getSpreadsheetTimeZone() {
    return this.timeZone;
  }

  getNumSheets() {
    return this.sheets.length;
  }
}

function createMenuBuilder() {
  const menu = {
    addItem() {
      return menu;
    },
    addSeparator() {
      return menu;
    },
    addToUi() {
      return menu;
    }
  };
  return menu;
}

export function createGasGlobals({ spreadsheet, timeZone = DEFAULT_TIME_ZONE }) {
  const Utilities = {
    formatDate(date, zone, format) {
      return formatInTimeZone(date, zone || timeZone, format);
    },
    parseDate(value, zone, format) {
      return parseInTimeZone(value, zone || timeZone, format);
    }
  };

  const SpreadsheetApp = {
    getActiveSpreadsheet() {
      return spreadsheet;
    },
    flush() {},
    newDataValidation() {
      return new FakeDataValidationBuilder();
    },
    getUi() {
      return {
        createMenu() {
          return createMenuBuilder();
        }
      };
    },
    BorderStyle: {
      SOLID_THICK: "SOLID_THICK",
      SOLID_MEDIUM: "SOLID_MEDIUM",
      SOLID: "SOLID",
      DASHED: "DASHED",
      DOTTED: "DOTTED",
      DOUBLE: "DOUBLE"
    }
  };

  const Charts = {
    ChartType: {
      AREA: "AREA",
      COLUMN: "COLUMN",
      COMBO: "COMBO",
      LINE: "LINE",
      BAR: "BAR",
      SCATTER: "SCATTER",
      PIE: "PIE"
    }
  };

  const LockService = {
    getScriptLock() {
      return {
        waitLock() {},
        releaseLock() {}
      };
    }
  };

  const Session = {
    getScriptTimeZone() {
      return timeZone;
    }
  };

  const Logger = {
    log() {}
  };

  return { SpreadsheetApp, Utilities, Charts, LockService, Session, Logger };
}
