import { flattenContour, matchContours } from "./core.js";

class SamakanTitikPanel extends HTMLElement {
  identifier = "samakan-titik";

  constructor(editor, pluginPath) {
    super();
    this.editor = editor;
    this.iconPath = `${pluginPath}/icon.svg`;
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        div { display: flex; flex-direction: column; gap: 0.7em; padding: 1em; }
        select, button, input[type="range"] { width: 100%; padding: 0.4em; }
      </style>
      <div>
        <strong>Samakan Titik</strong>
        <button id="load">Muat layer glyph ini</button>
        <label>Master 1<select id="a"></select></label>
        <label>Master 2<select id="b"></select></label>
        <button id="run">Samakan titik</button>
        <hr style="width:100%">
        <strong>Tegaskan otomatis</strong>
        <small>Master 2 = sumber organik. Isi Master 1 akan DITIMPA.</small>
        <label>Toleransi (unit): <output id="val">40</output>
          <input id="tol" type="range" min="5" max="200" value="40"></label>
        <label><input id="snap" type="checkbox" checked> Luruskan garis hampir datar/tegak</label>
        <button id="flat">Buat Master 1 dari Master 2</button>
        <small id="msg"></small>
      </div>`;
    this.$ = (id) => root.getElementById(id);
    this.$("load").onclick = () => this.guard(() => this.loadLayers());
    this.$("run").onclick = () => this.guard(() => this.run());
    this.$("tol").oninput = () => (this.$("val").value = this.$("tol").value);
    this.$("flat").onclick = () => this.guard(() => this.flatten());
  }

  async flatten() {
    const a = this.$("a").value, b = this.$("b").value;
    const scene = this.editor.sceneController;
    if (!this.glyphName || this.glyphName !== scene.sceneModel.getSelectedGlyphName())
      throw new Error("klik 'Muat layer' lagi");
    if (a === b) throw new Error("pilih dua layer berbeda");
    const tolerance = Number(this.$("tol").value), snap = this.$("snap").checked;
    let message = "", failure;
    await scene.editGlyphAndRecordChanges((glyph) => {
      try {
        const source = glyph.layers[b].glyph.path, target = glyph.layers[a].glyph.path;
        const results = source.unpackedContours().map((c) => flattenContour(c, tolerance, snap));
        // sumber ditulis ulang dalam bentuk ternormalisasi agar titik awalnya sama
        const originals = source.unpackedContours().map((c) => matchContours(c, c)[0]);
        while (target.numContours) target.deleteContour(0);
        results.forEach((c, i) => {
          target.appendUnpackedContour(c);
          source.setUnpackedContour(i, originals[i]);
        });
        message = `Master 1 dibuat: ${results.length} kontur`;
      } catch (e) { failure = e; }
      return "tegaskan otomatis";
    });
    if (failure) throw failure;
    this.$("msg").textContent = message || "Tidak ada perubahan";
  }

  async guard(fn) {
    try { await fn(); } catch (e) { console.error(e); this.$("msg").textContent = "Gagal: " + e.message; }
  }

  async loadLayers() {
    const name = this.editor.sceneController.sceneModel.getSelectedGlyphName();
    if (!name) throw new Error("pilih glyph dulu");
    const controller = await this.editor.fontController.getGlyph(name);
    const layers = Object.keys(controller.glyph.layers);
    for (const id of ["a", "b"]) {
      this.$(id).replaceChildren(...layers.map((l) => new Option(l, l)));
    }
    if (layers.length > 1) this.$("b").selectedIndex = 1;
    this.glyphName = name;
    this.$("msg").textContent = `Glyph "${name}": ${layers.length} layer`;
  }

  async run() {
    const a = this.$("a").value, b = this.$("b").value;
    const scene = this.editor.sceneController;
    if (!this.glyphName || this.glyphName !== scene.sceneModel.getSelectedGlyphName())
      throw new Error("klik 'Muat layer' lagi");
    if (a === b) throw new Error("pilih dua layer berbeda");
    let message = "", failure;
    await scene.editGlyphAndRecordChanges((glyph) => {
      try {
        const pathA = glyph.layers[a].glyph.path, pathB = glyph.layers[b].glyph.path;
        if (pathA.numContours !== pathB.numContours)
          throw new Error(`jumlah kontur beda (${pathA.numContours} vs ${pathB.numContours})`);
        // hitung semua dulu, baru tulis, supaya tidak setengah jadi
        const results = [];
        for (let i = 0; i < pathA.numContours; i++)
          results.push(matchContours(pathA.getUnpackedContour(i), pathB.getUnpackedContour(i)));
        results.forEach(([ca, cb], i) => {
          pathA.setUnpackedContour(i, ca);
          pathB.setUnpackedContour(i, cb);
        });
        message = `Selesai: ${results.length} kontur`;
      } catch (e) { failure = e; }
      return "samakan titik";
    });
    if (failure) throw failure;
    this.$("msg").textContent = message || "Tidak ada perubahan";
  }
}

customElements.define("panel-samakan-titik", SamakanTitikPanel);

export function initPlugin(editor, pluginPath) {
  editor.addSidebarPanel(new SamakanTitikPanel(editor, pluginPath), "right");
}
