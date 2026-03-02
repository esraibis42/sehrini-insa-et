# 🏙️ Şehrini İnşa Et – Alan ve Çevre Öğreniyorum

An interactive educational web app for middle school students to learn **area** and **perimeter** concepts by drawing buildings on a grid.

---

## 📁 File Structure

```
matematik_site/
├── index.html   ← Main HTML page
├── style.css    ← All styling (city theme, responsive)
├── script.js    ← All logic (drawing, tasks, validation)
└── README.md    ← This file
```

---

## ▶️ How to Run Locally

**No installation or build step needed.** Just open the file in any browser:

```bash
# Option 1: Double-click index.html in Finder

# Option 2: Open via terminal
open /Users/y.akilli/matematik_site/index.html

# Option 3: Use a simple local server (avoids any CORS issues)
cd /Users/y.akilli/matematik_site
python3 -m http.server 8080
# Then visit http://localhost:8080 in your browser
```

---

## 🌐 How to Publish Online (Free Static Hosting)

This project is 100% static — no server, no database, no build step. You can host it anywhere.

### Option A: GitHub Pages (Recommended)

1. Create a free account at [github.com](https://github.com)
2. Create a new repository (e.g. `sehrini-insa-et`)
3. Upload all three files (`index.html`, `style.css`, `script.js`)
4. Go to **Settings → Pages → Source → Deploy from branch → main**
5. Your site will be live at: `https://your-username.github.io/sehrini-insa-et/`

### Option B: Netlify Drop (Fastest — no account needed)

1. Go to [netlify.com/drop](https://app.netlify.com/drop)
2. Drag and drop your entire `matematik_site` folder onto the page
3. You'll instantly get a shareable URL

### Option C: Vercel

1. Install Vercel CLI: `npm install -g vercel`
2. Run inside the project folder: `vercel`
3. Follow the prompts — it will deploy in ~30 seconds

---

## 🎮 Features

| Feature | Description |
|---|---|
| 🎲 Random Tasks | 7 unique tasks generated each session |
| ✏️ Draw | Click & drag on the grid to draw rectangles |
| 🏗️ Validate | Automatic area & perimeter checking |
| ↩ Undo | Ctrl+Z or "Geri Al" button removes the last building |
| 🗑 Delete | Click a building to select it, then press "Sil" |
| 💡 Hints | Auto-shown after 3 failed attempts; or click "İpucu Al" |
| 🔄 Reset | "Yeniden Başla" clears everything and generates new tasks |
| 📊 Live Stats | Real-time area & perimeter while drawing |

---

## 🛠️ Technical Notes

- Pure **HTML + CSS + Vanilla JavaScript** — no frameworks
- Uses the **Canvas API** for grid drawing
- High-DPI screen support via `devicePixelRatio`
- Fully **responsive** (works on tablet & mobile)
- Keyboard shortcuts: `Ctrl+Z` (undo), `Esc` (cancel draw / deselect), `Delete` (delete selected)
- No external dependencies except Google Fonts (loaded via CDN)
- No absolute file paths — works from any folder or URL

---

## 📚 Educational Goals

Students explore:
- That different rectangles can have the **same area** but different dimensions
- The relationship between **shape** (square vs. rectangle) and perimeter
- That a fixed area can have a **minimum or maximum** perimeter
- That area is additive (sum of building areas)
