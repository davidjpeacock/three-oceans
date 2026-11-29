# Getting Started with Three Oceans

This guide walks through prerequisites, installation options, first-run Google
Apps Script authorization, and verifying your workbook.

---

## Prerequisites

- **A Google Account** with access to Google Drive and Google Sheets.
- **A desktop web browser** (recommended for initial setup and chart viewing).
- *(Optional, for CLI deployment only)* **Node.js** and Google's **`@google/clasp`** CLI tool.

### Permissions & Privacy
Three Oceans runs entirely inside your own Google account. Its manifest
(`src/appsscript.json`) requests only two minimal OAuth scopes:
- `spreadsheets.currentonly` — Read and edit **only the specific spreadsheet** this script is bound to (it cannot see or access any other files in your Google Drive).
- `script.container.ui` — Add the **Three Oceans** menu to the spreadsheet toolbar.

No external servers, analytics, or third-party APIs are contacted.

---

## Setup Path A: Copy the Google Sheet Template (Recommended)

1. Open the **Three Oceans Master Template** link and click **Make a copy**.
   - This clones both the spreadsheet and its bound Apps Script project into your Google Drive.
2. Wait 5–10 seconds after the copied sheet opens for the **Three Oceans** menu to appear in the top toolbar (next to **Help**).
3. Click **Three Oceans → Rebuild All Sheets & Charts** (or edit any value on the `Accounts` tab) to trigger first-time authorization.
4. Complete the **First-Run Authorization** steps below.

---

## Setup Path B: Manual Source Installation

If you prefer to inspect every line of code before running it:

1. Create a brand-new blank spreadsheet at [sheets.new](https://sheets.new) and name it **Three Oceans**.
2. In the menu bar, click **Extensions → Apps Script**.
3. In the Apps Script editor:
   - Click the **Project Settings** gear icon on the left and check **Show "appsscript.json" manifest file in editor**.
   - Open `appsscript.json` in the editor and replace its contents with [`src/appsscript.json`](../src/appsscript.json).
   - Return to the **Editor** (`< >`) view. Rename the default `Code.gs` file to `ConfigAndUtils.gs` and paste in [`src/ConfigAndUtils.gs`](../src/ConfigAndUtils.gs).
   - Click the **`+` (Add a file) → Script** button four times to create:
     - `AccountsSheet.gs`
     - `ProjectionEngine.gs`
     - `TaxAndDrawdown.gs`
     - `DebtPayoff.gs`
   - Paste the matching code from [`src/`](../src/) into each file and click **Save project** (`Ctrl+S` / `Cmd+S`).
4. Switch back to your Google Sheet tab and **reload the browser page**.
5. Once the **Three Oceans** menu appears in the toolbar, click **Three Oceans → Initialize / Verify Accounts Tab**, authorize the script (see below), and then click **Three Oceans → Rebuild All Sheets & Charts**.

---

## Setup Path C: `clasp` CLI Workflow

    git clone https://github.com/<your-username>/three-oceans.git
    cd three-oceans/src
    npm install -g @google/clasp
    clasp login
    clasp create --type sheets --title "Three Oceans"
    clasp push

Open the newly created Google Sheet from your Drive, reload to load the **Three Oceans** menu, and run **Initialize / Verify Accounts Tab** followed by **Rebuild All Sheets & Charts**.

---

## First-Run Authorization (What to Expect)

Because Three Oceans is a self-hosted open-source script rather than a commercial Google Workspace Marketplace app, Google displays an unverified-app warning the first time you run it:

1. Click **OK / Continue** on the *Authorization required* dialog and select your Google account.
2. On the *"Google hasn't verified this app"* screen, click **Advanced** (bottom-left).
3. Click **Go to Three Oceans (unsafe)** at the bottom.
4. Review the two requested permissions and click **Allow**.
5. Re-click your menu action (**Rebuild All Sheets & Charts**) once if the first click was intercepted by the authorization prompt.

---

## Verifying Your Installation

Once initialized and rebuilt, your workbook will automatically organize its tabs in this exact left-to-right order:

1. `Accounts` (your sole input and control tab)
2. `Projection`
3. `Projection Charts`
4. `Drawdown`
5. `Drawdown Charts`
6. `Debt Payoff`
7. `Debt Charts`

Try changing a number on `Accounts` (for example, `Monthly Top-Up:` in the Debt Settings box) and pressing `Enter`—the dependent sheets and charts will automatically recalculate in the background while keeping your cursor right where you are.

---

## Troubleshooting

- **The "Three Oceans" menu doesn't appear:** Wait a few seconds after page load, or refresh the browser tab. Ensure all five `.gs` files were saved in **Extensions → Apps Script**.
- **Edits don't trigger updates immediately:** If you type partial data into a new row (for example, an Account Name without a balance or return yet), Three Oceans waits until the required fields in that row are filled before rebuilding.
- **Red-shaded Rollover cells on `Accounts`:** If `Rollover to Investments:` is set to `On` and you enter a specific `Rollover Account:` or `Rollover Vehicle:` that does not match any row in Columns `A:B`, Three Oceans highlights those cells in light red as a warning until the names match.