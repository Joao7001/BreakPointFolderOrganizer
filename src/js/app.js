/**
 * Break Point — Estado da Aplicação e Controlador de Interface (UI)
 */

window.currentActiveTab = "workflow";

// Substitui o window.alert nativo (que no Electron/Windows trava o foco dos inputs de texto)
// por um modal HTML no padrão Break Point que preserva o foco do teclado.
window.showBpNotice = function (message) {
  let modal = document.getElementById("bpCustomAlertModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "bpCustomAlertModal";
    modal.className = "fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4";
    modal.innerHTML = `
      <div class="bg-[#faf7f1] border-2 border-[#17181c] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
        <div class="flex items-center gap-2.5 border-b border-[#e2dac9] pb-3">
          <span class="px-2.5 py-1 rounded bg-[#17181c] text-[#f3be4f] font-black text-[10px] uppercase tracking-wider">AVISO · BREAK POINT</span>
        </div>
        <div id="bpCustomAlertText" class="text-sm font-semibold text-[#17181c] whitespace-pre-line leading-relaxed"></div>
        <div class="flex justify-end pt-2">
          <button id="bpCustomAlertOkBtn" type="button" class="px-5 py-2.5 rounded-lg bg-[#17181c] hover:bg-[#2c2e36] text-[#faf7f1] text-xs font-black uppercase tracking-wider cursor-pointer shadow">
            OK, Entendi
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const closeAlert = () => {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      if (window.bpUpdater?.ensureFocus) window.bpUpdater.ensureFocus();
    };
    modal.querySelector("#bpCustomAlertOkBtn").addEventListener("click", closeAlert);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeAlert();
    });
  }
  const textEl = modal.querySelector("#bpCustomAlertText");
  if (textEl) textEl.textContent = String(message || "");
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  const okBtn = modal.querySelector("#bpCustomAlertOkBtn");
  if (okBtn) setTimeout(() => okBtn.focus(), 20);
};
window.alert = window.showBpNotice;

window.syncHeaderBadgesImmediate = function () {
  const isMystore = window.currentActiveTab === "mystore";
  const mainBadge = document.getElementById("previewPrefixBadge");
  const zipBadge = document.getElementById("previewZipUpBadge");
  const zipText = document.getElementById("previewZipUpText");
  const setupZipContainer = document.getElementById("containerZipUpLetter");

  if (isMystore) {
    const mystoreNumEl = document.getElementById("mystoreNewNumber");
    const rawNum = mystoreNumEl ? mystoreNumEl.value.trim().replace(/^#+/, "") : "";
    const displayNum = rawNum || "---";
    if (mainBadge) mainBadge.textContent = `#${displayNum} (Letras Auto)`;
    if (zipBadge) zipBadge.classList.add("hidden");
    return;
  }

  const numEl = document.getElementById("inputDesignNumber");
  const letEl = document.getElementById("inputDesignLetter");
  const typeEl = document.getElementById("selectTopwearType");
  const zipEl = document.getElementById("inputZipUpLetter");

  if (!numEl || !letEl || !typeEl || !zipEl) return;

  const rawNum = numEl.value.trim().replace(/^#+/, "");
  const rawLet = letEl.value.trim().toUpperCase();
  const topType = typeEl.value;
  const rawZipLet = zipEl.value.trim().toUpperCase();

  const displayNum = rawNum || "---";
  const displayLet = rawLet || "-";
  const displayZipLet = rawZipLet || "-";

  const extraDesigns = typeof AppState !== "undefined" && Array.isArray(AppState.extraDesigns) ? AppState.extraDesigns : [];
  const isMulti = extraDesigns.length > 0;
  const isLetterAfterA = Boolean(rawLet && rawLet !== "A");

  const multiBadge = document.getElementById("badgeMultiSetupActive");
  if (multiBadge) {
    if (isMulti) {
      multiBadge.textContent = "Multi Setup Ativo · Subpastas por #Letra";
      multiBadge.classList.remove("hidden");
    } else if (isLetterAfterA) {
      multiBadge.textContent = "Letra após A · Subpastas por #Letra";
      multiBadge.classList.remove("hidden");
    } else {
      multiBadge.classList.add("hidden");
    }
  }

  document.querySelectorAll(".extra-design-number-display").forEach((el) => {
    if (el.tagName === "INPUT") el.value = `#${displayNum}`;
    else el.textContent = `#${displayNum}`;
  });

  if (mainBadge) {
    if (isMulti) {
      const allLetters = [displayLet, ...extraDesigns.map(d => (d.designLetter || "").trim().toUpperCase() || "-")];
      mainBadge.textContent = `#${displayNum} ${allLetters.join(" ")}`;
    } else {
      mainBadge.textContent = `#${displayNum} ${displayLet}`;
    }
  }

  if (setupZipContainer) {
    setupZipContainer.classList.toggle("hidden", topType !== "Centered");
  }

  if (!isMulti && topType === "Centered") {
    if (zipBadge) zipBadge.classList.remove("hidden");
    if (zipText) zipText.textContent = `#${displayNum} ${displayZipLet}`;
  } else {
    if (zipBadge) zipBadge.classList.add("hidden");
  }
};

const AppState = {
  mockupFile: null,
  finalFile: null,
  extraZipFiles: [],
  rawEntriesCache: [],
  extraDesigns: [],
  extraDesignCounter: 1,
  processingQueue: [],
  lastExportResult: null,
  activeModalItemId: null,
  mystoreOldZip: null,
  mystoreNewMockupsZip: null,
  mystoreExportBlob: null,

  // Estado do módulo Relatório de Estoque Shopify (Inventory Report)
  invInventoryFile: null,
  invTagsFile: null,
  invLastRows: [],
  invLastBlob: null,
  invLastFilename: "relatorio_estoque.xlsx",

  isMultiDesign() {
    return this.extraDesigns.length > 0;
  },

  shouldSeparateSubfolders(designLetter) {
    if (this.isMultiDesign()) return true;
    const clean = String(designLetter || "").trim().toUpperCase();
    return Boolean(clean && clean !== "A");
  },

  getConfig() {
    const designLetter = (document.getElementById("inputDesignLetter").value.trim() || "L").toUpperCase();
    return {
      designNumber: document.getElementById("inputDesignNumber").value.trim() || "980",
      designLetter,
      topwearType: document.getElementById("selectTopwearType").value,
      zipUpLetter: (document.getElementById("inputZipUpLetter").value.trim() || "B").toUpperCase(),
      defaultAcademy: document.getElementById("inputDefaultAcademy").value.trim(),
      onlyCreateActiveFolders: true,
      autoRemoveThumbnailsAndPatches: true,
      shareMockupsAdultKids: true,
      enableVisualAI: true,
      isMultiDesign: this.shouldSeparateSubfolders(designLetter)
    };
  },

  getAllDesignConfigs() {
    const baseCfg = this.getConfig();
    const isMulti = this.isMultiDesign();
    const list = [{ ...baseCfg, id: "d1", index: 0, isMultiDesign: this.shouldSeparateSubfolders(baseCfg.designLetter) }];
    this.extraDesigns.forEach((d, idx) => {
      const extraLet = (d.designLetter || "").trim().toUpperCase() || "A";
      list.push({
        id: d.id,
        index: idx + 1,
        designNumber: baseCfg.designNumber,
        designLetter: extraLet,
        topwearType: d.topwearType || "Centered",
        zipUpLetter: (d.zipUpLetter || "B").trim().toUpperCase(),
        defaultAcademy: (d.defaultAcademy || "").trim() || baseCfg.defaultAcademy,
        onlyCreateActiveFolders: true,
        autoRemoveThumbnailsAndPatches: true,
        shareMockupsAdultKids: true,
        enableVisualAI: true,
        isMultiDesign: isMulti || this.shouldSeparateSubfolders(extraLet)
      });
    });
    return list;
  },

  getAllAvailableFolders() {
    const seen = new Set();
    const result = [];
    for (const cfg of this.getAllDesignConfigs()) {
      const folders = BreakPointConfig.getStandardFolders(cfg.designNumber, cfg.designLetter, cfg.topwearType, cfg.zipUpLetter, !!cfg.isMultiDesign);
      for (const f of folders) {
        if (!seen.has(f)) {
          seen.add(f);
          result.push(f);
        }
      }
    }
    return result;
  }
};

const UIController = {
  init() {
    this.bindEvents();
    window.syncHeaderBadgesImmediate();

    // Garante que qualquer clique em campos de texto restaure o foco de teclado no Electron/Windows
    document.addEventListener("mousedown", (e) => {
      const target = e.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        if (window.bpUpdater?.ensureFocus) {
          window.bpUpdater.ensureFocus();
        }
      }
    }, true);
  },

  async assignMultipleZipsAndAnalyze(fileList) {
    const files = Array.from(fileList || []).filter(f => f.name.toLowerCase().endsWith(".zip") || f.type.includes("zip"));
    if (files.length === 0) return alert("Por favor, selecione arquivos no formato .ZIP.");

    AppState.extraZipFiles = [];
    if (files.length === 1) {
      if (/final/i.test(files[0].name) && !/mockup/i.test(files[0].name)) AppState.finalFile = files[0];
      else AppState.mockupFile = files[0];
    } else {
      AppState.mockupFile = null;
      AppState.finalFile = null;
      const remaining = [];
      for (const f of files) {
        const lower = f.name.toLowerCase();
        if (!AppState.mockupFile && lower.includes("mockup")) AppState.mockupFile = f;
        else if (!AppState.finalFile && lower.includes("final")) AppState.finalFile = f;
        else remaining.push(f);
      }
      for (const rem of remaining) {
        if (!AppState.mockupFile) AppState.mockupFile = rem;
        else if (!AppState.finalFile) AppState.finalFile = rem;
        else AppState.extraZipFiles.push(rem);
      }
    }

    document.getElementById("statusMockupZip").textContent = AppState.mockupFile ? `✓ ${AppState.mockupFile.name}` : "Nenhum arquivo selecionado";
    document.getElementById("statusFinalZip").textContent = AppState.finalFile ? `✓ ${AppState.finalFile.name}` : "Nenhum arquivo selecionado";
    document.getElementById("badgeBothZipsStatus").classList.remove("hidden");
    if (!AppState.isMultiDesign()) {
      await this.handleAnalyze();
    }
  },

  assignMultipleMystoreZips(fileList) {
    const files = Array.from(fileList || []).filter(f => f.name.toLowerCase().endsWith(".zip") || f.type.includes("zip"));
    if (files.length === 0) return alert("Por favor, selecione arquivos no formato .ZIP.");

    if (files.length === 1) {
      if (/mockup/i.test(files[0].name)) AppState.mystoreNewMockupsZip = files[0];
      else AppState.mystoreOldZip = files[0];
    } else {
      AppState.mystoreOldZip = null;
      AppState.mystoreNewMockupsZip = null;
      const remaining = [];
      for (const f of files) {
        const lower = f.name.toLowerCase();
        if (!AppState.mystoreNewMockupsZip && lower.includes("mockup")) {
          AppState.mystoreNewMockupsZip = f;
        } else {
          remaining.push(f);
        }
      }
      for (const rem of remaining) {
        if (!AppState.mystoreOldZip) AppState.mystoreOldZip = rem;
        else if (!AppState.mystoreNewMockupsZip) AppState.mystoreNewMockupsZip = rem;
      }
    }

    document.getElementById("mystoreStatusOldZip").textContent = AppState.mystoreOldZip ? `✓ ${AppState.mystoreOldZip.name}` : "Nenhum arquivo selecionado";
    document.getElementById("mystoreStatusNewMockupsZip").textContent = AppState.mystoreNewMockupsZip ? `✓ ${AppState.mystoreNewMockupsZip.name}` : "Nenhum arquivo selecionado";
    const badge = document.getElementById("mystoreBadgeBothStatus");
    badge.classList.remove("hidden");
    badge.textContent = `✓ ${files.length} ZIP(s) Carregado(s)`;
  },

  bindEvents() {
    // Botões de navegação principal no Topo (Header)
    document.getElementById("btnNavFolderOrganizer").addEventListener("click", () => this.switchMainApp("folder_organizer"));
    document.getElementById("btnNavInventoryReport").addEventListener("click", () => this.switchMainApp("inventory_report"));

    document.getElementById("btnTabWorkflow").addEventListener("click", () => this.switchTab("workflow"));
    document.getElementById("btnTabMystore").addEventListener("click", () => this.switchTab("mystore"));

    ["inputDesignNumber", "inputDesignLetter", "selectTopwearType", "inputZipUpLetter", "inputDefaultAcademy"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const onUpdate = () => {
        window.syncHeaderBadgesImmediate();
        this.rebuildAllQueuesIfCached();
      };
      el.addEventListener("input", onUpdate);
      el.addEventListener("change", onUpdate);
    });

    const btnAddBottom = document.getElementById("btnAddExtraDesignBottom");
    if (btnAddBottom) btnAddBottom.addEventListener("click", () => this.addExtraDesign());

    const fileBothInput = document.getElementById("fileBothZips");
    document.getElementById("btnSelectBothZips").addEventListener("click", () => {
      fileBothInput.value = "";
      fileBothInput.click();
    });
    fileBothInput.addEventListener("change", (e) => {
      if (e.target.files?.length > 0) this.assignMultipleZipsAndAnalyze(e.target.files);
    });

    const dropzoneBoth = document.getElementById("dropzoneBothZips");
    dropzoneBoth.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzoneBoth.classList.add("border-[#f3be4f]");
    });
    dropzoneBoth.addEventListener("dragleave", () => dropzoneBoth.classList.remove("border-[#f3be4f]"));
    dropzoneBoth.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzoneBoth.classList.remove("border-[#f3be4f]");
      if (e.dataTransfer?.files?.length > 0) this.assignMultipleZipsAndAnalyze(e.dataTransfer.files);
    });

    document.getElementById("fileMockupZip").addEventListener("change", (e) => {
      AppState.mockupFile = e.target.files[0] || null;
      document.getElementById("statusMockupZip").textContent = AppState.mockupFile ? `✓ ${AppState.mockupFile.name}` : "Nenhum arquivo selecionado";
    });
    document.getElementById("fileFinalZip").addEventListener("change", (e) => {
      AppState.finalFile = e.target.files[0] || null;
      document.getElementById("statusFinalZip").textContent = AppState.finalFile ? `✓ ${AppState.finalFile.name}` : "Nenhum arquivo selecionado";
    });

    document.getElementById("btnAnalyze").addEventListener("click", () => this.handleAnalyze());
    document.getElementById("btnCancelOp").addEventListener("click", () => { ZipProcessor.cancelRequested = true; });
    document.getElementById("btnResetAll").addEventListener("click", () => this.handleReset());
    document.getElementById("btnConfirmProcess").addEventListener("click", () => this.handleConfirmExport());
    document.getElementById("btnDownloadUnifiedZip").addEventListener("click", () => this.triggerBlobDownload());

    document.getElementById("btnRestoreAllExcluded").addEventListener("click", () => {
      const excludedItems = AppState.processingQueue.filter((i) => i.autoExcluded && !ExclusionFilterEngine.isGiOrBeltPatch(i.originalName, i.relativePath));
      for (const it of excludedItems) this.restoreAndLearnExcludedItem(it);
      this.refreshAllPreviewViews();
    });

    document.getElementById("inputSearchTable").addEventListener("input", () => this.renderPreviewTable());
    document.getElementById("selectFilterStatus").addEventListener("change", () => this.renderPreviewTable());
    document.getElementById("chkShowEmptyFolders").addEventListener("change", () => this.renderUnifiedFolderTree());

    // Eventos do Módulo MY STORE
    const mystoreBothInput = document.getElementById("mystoreFileBothZips");
    document.getElementById("btnMystoreSelectBoth").addEventListener("click", () => {
      mystoreBothInput.value = "";
      mystoreBothInput.click();
    });
    mystoreBothInput.addEventListener("change", (e) => {
      if (e.target.files?.length > 0) this.assignMultipleMystoreZips(e.target.files);
    });

    const mystoreDrop = document.getElementById("mystoreDropzoneBoth");
    mystoreDrop.addEventListener("dragover", (e) => {
      e.preventDefault();
      mystoreDrop.classList.add("border-[#f3be4f]");
    });
    mystoreDrop.addEventListener("dragleave", () => mystoreDrop.classList.remove("border-[#f3be4f]"));
    mystoreDrop.addEventListener("drop", (e) => {
      e.preventDefault();
      mystoreDrop.classList.remove("border-[#f3be4f]");
      if (e.dataTransfer?.files?.length > 0) this.assignMultipleMystoreZips(e.dataTransfer.files);
    });

    document.getElementById("mystoreFileOldZip").addEventListener("change", (e) => {
      AppState.mystoreOldZip = e.target.files[0] || null;
      document.getElementById("mystoreStatusOldZip").textContent = AppState.mystoreOldZip ? `✓ ${AppState.mystoreOldZip.name}` : "Nenhum arquivo selecionado";
    });
    document.getElementById("mystoreFileNewMockupsZip").addEventListener("change", (e) => {
      AppState.mystoreNewMockupsZip = e.target.files[0] || null;
      document.getElementById("mystoreStatusNewMockupsZip").textContent = AppState.mystoreNewMockupsZip ? `✓ ${AppState.mystoreNewMockupsZip.name}` : "Nenhum arquivo selecionado";
    });
    document.getElementById("btnMystoreProcess").addEventListener("click", () => this.handleMyStoreProcess());
    document.getElementById("btnMystoreReset").addEventListener("click", () => this.handleMystoreReset());

    document.getElementById("btnMystoreDownload").addEventListener("click", () => {
      if (!AppState.mystoreExportBlob) return;
      const num = document.getElementById("mystoreNewNumber").value.trim().replace(/^#+/, "") || "8001";
      const url = URL.createObjectURL(AppState.mystoreExportBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `MyStore_#${num}_Atualizado.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });

    document.getElementById("btnCloseModal").addEventListener("click", () => this.closeImageModal());
    document.getElementById("btnModalSave").addEventListener("click", () => this.saveModalChanges());
    document.getElementById("imagePreviewModal").addEventListener("click", (e) => {
      if (e.target.id === "imagePreviewModal") this.closeImageModal();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeImageModal();
    });

    // Eventos do Módulo Relatório de Estoque Shopify (Inventory Report)
    this.bindInventoryReportEvents();

    // Eventos do Modal de Atualização Automática (Padrão Break Point)
    this.bindAutoUpdateEvents();
  },

  switchMainApp(appName) {
    const isFolderApp = appName === "folder_organizer";
    document.getElementById("appFolderOrganizer").classList.toggle("hidden", !isFolderApp);
    document.getElementById("appInventoryReport").classList.toggle("hidden", isFolderApp);

    const btnFolder = document.getElementById("btnNavFolderOrganizer");
    const btnInv = document.getElementById("btnNavInventoryReport");
    const badge = document.getElementById("headerPortalBadge");
    const subtitle = document.getElementById("headerPortalSubtitle");

    if (isFolderApp) {
      btnFolder.className = "px-4 py-2 rounded-lg bg-[#f3be4f] text-[#17181c] text-xs font-black uppercase tracking-wider transition shadow-sm border border-[#f3be4f] cursor-pointer inline-flex items-center gap-2";
      btnInv.className = "px-4 py-2 rounded-lg bg-[#25272e] hover:bg-[#32353e] text-[#faf7f1] text-xs font-black uppercase tracking-wider transition border border-[#3d404c] cursor-pointer inline-flex items-center gap-2";
      if (badge) badge.textContent = "SETUP PORTAL";
      if (subtitle) subtitle.textContent = "Print Files & Mockup Organizer";
    } else {
      btnInv.className = "px-4 py-2 rounded-lg bg-[#f3be4f] text-[#17181c] text-xs font-black uppercase tracking-wider transition shadow-sm border border-[#f3be4f] cursor-pointer inline-flex items-center gap-2";
      btnFolder.className = "px-4 py-2 rounded-lg bg-[#25272e] hover:bg-[#32353e] text-[#faf7f1] text-xs font-black uppercase tracking-wider transition border border-[#3d404c] cursor-pointer inline-flex items-center gap-2";
      if (badge) badge.textContent = "INVENTORY PORTAL";
      if (subtitle) subtitle.textContent = "Shopify Inventory & Tags Report";
    }
  },

  switchTab(tab) {
    window.currentActiveTab = tab;
    const isSetup = tab === "workflow";
    document.getElementById("viewWorkflow").classList.toggle("hidden", !isSetup);
    document.getElementById("viewMystore").classList.toggle("hidden", isSetup);

    const btnSetup = document.getElementById("btnTabWorkflow");
    const btnMystore = document.getElementById("btnTabMystore");

    if (isSetup) {
      btnSetup.className = "px-4 py-2 rounded-lg bg-[#17181c] text-[#faf7f1] text-xs font-black uppercase tracking-wider transition shadow-sm border-2 border-[#17181c] cursor-pointer";
      btnMystore.className = "px-4 py-2 rounded-lg bg-[#f2ece1] hover:bg-[#e5dec9] text-[#4a463d] text-xs font-black uppercase tracking-wider transition border-2 border-[#cfc6b4] cursor-pointer";
    } else {
      btnMystore.className = "px-4 py-2 rounded-lg bg-[#17181c] text-[#faf7f1] text-xs font-black uppercase tracking-wider transition shadow-sm border-2 border-[#17181c] cursor-pointer";
      btnSetup.className = "px-4 py-2 rounded-lg bg-[#f2ece1] hover:bg-[#e5dec9] text-[#4a463d] text-xs font-black uppercase tracking-wider transition border-2 border-[#cfc6b4] cursor-pointer";
    }
    window.syncHeaderBadgesImmediate();
  },

  async handleMyStoreProcess() {
    if (!AppState.mystoreOldZip) {
      alert("Por favor, selecione o ZIP 1 (Pasta Pronta do Cliente).");
      return;
    }
    const newNum = document.getElementById("mystoreNewNumber").value.trim();
    const replaceMode = document.getElementById("mystoreReplaceMode").value;

    if (!newNum) {
      alert("Por favor, preencha o Novo Customer / Design # da My Store.");
      return;
    }

    try {
      const res = await MyStoreEngine.processMyStore(AppState.mystoreOldZip, AppState.mystoreNewMockupsZip, {
        newNumber: newNum,
        replaceMode
      });

      AppState.mystoreExportBlob = res.blob;
      document.getElementById("mystoreResultSection").classList.remove("hidden");
      document.getElementById("mystoreSummaryCards").innerHTML = `
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[10px] font-bold uppercase text-[#4a463d]">Final Files Mantidos</div><div class="text-2xl font-black text-[#15603e]">${res.stats.keptFinalFilesCount}</div></div>
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[10px] font-bold uppercase text-[#4a463d]">Mockups Antigos Deletados</div><div class="text-2xl font-black text-[#bf2626]">${res.stats.deletedOldMockupsCount}</div></div>
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[10px] font-bold uppercase text-[#4a463d]">Mockups Padrão Mantidos</div><div class="text-2xl font-black text-[#b45309]">${res.stats.keptExistingMockupsCount}</div></div>
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[10px] font-bold uppercase text-[#4a463d]">Novos Mockups Inseridos</div><div class="text-2xl font-black text-[#1e40af]">${res.stats.addedNewMockupsCount}</div></div>
      `;
      document.getElementById("mystoreLogContainer").innerHTML = res.logs.map(l => `<div>${l}</div>`).join("");
      document.getElementById("mystoreResultSection").scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      alert(`Erro no processamento da My Store: ${err.message}`);
    }
  },

  handleMystoreReset() {
    AppState.mystoreOldZip = null;
    AppState.mystoreNewMockupsZip = null;
    AppState.mystoreExportBlob = null;
    document.getElementById("mystoreNewNumber").value = "";
    document.getElementById("mystoreFileOldZip").value = "";
    document.getElementById("mystoreFileNewMockupsZip").value = "";
    document.getElementById("mystoreFileBothZips").value = "";
    document.getElementById("mystoreBadgeBothStatus").classList.add("hidden");
    document.getElementById("mystoreStatusOldZip").textContent = "Nenhum arquivo selecionado";
    document.getElementById("mystoreStatusNewMockupsZip").textContent = "Nenhum arquivo selecionado";
    document.getElementById("mystoreResultSection").classList.add("hidden");
    window.syncHeaderBadgesImmediate();
  },

  addExtraDesign() {
    AppState.extraDesignCounter += 1;
    const id = `extra_${AppState.extraDesignCounter}`;
    AppState.extraDesigns.push({
      id,
      designLetter: "",
      topwearType: "Centered",
      zipUpLetter: "",
      defaultAcademy: "",
      mockupFile: null,
      finalFile: null,
      extraZipFiles: [],
      rawEntriesCache: []
    });
    this.renderExtraDesigns();
    window.syncHeaderBadgesImmediate();
    this.rebuildAllQueuesIfCached();
  },

  removeExtraDesign(id) {
    AppState.extraDesigns = AppState.extraDesigns.filter(d => d.id !== id);
    this.renderExtraDesigns();
    window.syncHeaderBadgesImmediate();
    this.rebuildAllQueuesIfCached();
  },

  assignExtraDesignMultipleZips(id, fileList) {
    const design = AppState.extraDesigns.find(d => d.id === id);
    if (!design) return;
    const files = Array.from(fileList || []).filter(f => f.name.toLowerCase().endsWith(".zip") || f.type.includes("zip"));
    if (files.length === 0) return alert("Por favor, selecione arquivos no formato .ZIP.");

    design.extraZipFiles = [];
    if (files.length === 1) {
      if (/final/i.test(files[0].name) && !/mockup/i.test(files[0].name)) design.finalFile = files[0];
      else design.mockupFile = files[0];
    } else {
      design.mockupFile = null;
      design.finalFile = null;
      const remaining = [];
      for (const f of files) {
        const lower = f.name.toLowerCase();
        if (!design.mockupFile && lower.includes("mockup")) design.mockupFile = f;
        else if (!design.finalFile && lower.includes("final")) design.finalFile = f;
        else remaining.push(f);
      }
      for (const rem of remaining) {
        if (!design.mockupFile) design.mockupFile = rem;
        else if (!design.finalFile) design.finalFile = rem;
        else design.extraZipFiles.push(rem);
      }
    }
    this.renderExtraDesigns();
  },

  renderExtraDesigns() {
    const container = document.getElementById("extraDesignsContainer");
    if (!container) return;
    if (AppState.extraDesigns.length === 0) {
      container.innerHTML = "";
      return;
    }
    const mainNum = (document.getElementById("inputDesignNumber")?.value.trim().replace(/^#+/, "")) || "---";

    container.innerHTML = AppState.extraDesigns.map((d, idx) => {
      const designNumberLabel = idx + 2;
      const isCentered = d.topwearType === "Centered";
      const hasBothLoaded = !!(d.mockupFile || d.finalFile);
      const mockupText = d.mockupFile ? `✓ ${d.mockupFile.name}` : "Nenhum arquivo selecionado";
      const finalText = d.finalFile ? `✓ ${d.finalFile.name}` : "Nenhum arquivo selecionado";

      return `
        <div class="border-2 border-[#d49b27] bg-[#fffdf8] rounded-xl p-4 sm:p-5 space-y-4 shadow-sm" data-extra-card="${d.id}">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#efe9dc] pb-2.5">
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded bg-[#17181c] text-[#f3be4f] font-black text-[11px] uppercase tracking-wider">Design #${designNumberLabel}</span>
              <span class="text-xs font-bold text-[#4a463d]">Mesmo Customer #: <strong class="extra-design-number-display font-mono text-[#17181c]">#${mainNum}</strong></span>
            </div>
            <button type="button" data-remove-extra="${d.id}" class="px-3 py-1.5 rounded-lg bg-[#fce8e6] hover:bg-[#f8d2ce] text-[#bf2626] font-bold text-[11px] uppercase cursor-pointer">
              ✖ Remover Design
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label class="block text-[11px] font-bold uppercase tracking-wider text-[#4a463d] mb-1.5">Customer / Design #</label>
              <input type="text" value="#${mainNum}" disabled class="extra-design-number-display w-full h-10 px-3.5 rounded-lg bg-[#f2ece1] border border-[#dcd3c0] text-[#4a463d] text-sm font-mono font-bold cursor-not-allowed" />
            </div>

            <div>
              <label class="block text-[11px] font-bold uppercase tracking-wider text-[#4a463d] mb-1.5">Design Letter *</label>
              <input type="text" data-extra-letter="${d.id}" value="${d.designLetter || ""}" maxlength="5" placeholder="EX: G" class="w-full h-10 px-3.5 rounded-lg bg-white border border-[#cfc6b4] text-[#17181c] placeholder-[#9ca3af] text-sm font-mono font-bold uppercase focus:border-[#17181c] focus:outline-none" />
            </div>

            <div>
              <label class="block text-[11px] font-bold uppercase tracking-wider text-[#4a463d] mb-1.5">Posição da Logo (Topwear) *</label>
              <select data-extra-topwear="${d.id}" class="w-full h-10 px-3 rounded-lg bg-white border border-[#cfc6b4] text-[#17181c] text-xs font-bold focus:border-[#17181c] focus:outline-none">
                <option value="Centered" ${isCentered ? "selected" : ""}>Centered (Separa Zip Up em # Letra)</option>
                <option value="Pocket" ${!isCentered ? "selected" : ""}>Pocket (Zip Up junta na mesma letra)</option>
              </select>
            </div>

            <div class="${isCentered ? "" : "hidden"}" data-extra-zip-container="${d.id}">
              <label class="block text-[11px] font-bold uppercase tracking-wider text-[#785212] mb-1.5">Zip Up Letter *</label>
              <input type="text" data-extra-zip-letter="${d.id}" value="${d.zipUpLetter || ""}" maxlength="5" placeholder="EX: B" class="w-full h-10 px-3.5 rounded-lg bg-[#fdf4dc] border border-[#d49b27] text-[#17181c] placeholder-[#a8997c] text-sm font-mono font-bold uppercase focus:outline-none" />
            </div>

            <div>
              <label class="block text-[11px] font-bold uppercase tracking-wider text-[#4a463d] mb-1.5">Academia Padrão (Opcional)</label>
              <input type="text" data-extra-academy="${d.id}" value="${d.defaultAcademy || ""}" placeholder="Herda do Design 1 se vazio" class="w-full h-10 px-3.5 rounded-lg bg-white border border-[#cfc6b4] text-[#17181c] placeholder-[#9ca3af] text-sm font-medium focus:border-[#17181c] focus:outline-none" />
            </div>
          </div>

          <div data-extra-dropzone="${d.id}" class="bg-[#17181c] text-[#faf7f1] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 border-2 border-transparent transition">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-bold uppercase tracking-widest text-[#f3be4f]">IMPORTAÇÃO UNIFICADA · DESIGN #${designNumberLabel}</span>
                <span class="${hasBothLoaded ? "" : "hidden"} px-2 py-0.5 rounded bg-[#1b7a4e] text-white text-[10px] font-bold">✓ Carregados</span>
              </div>
              <div class="text-xs font-bold text-white mt-0.5">Selecione os 2 ZIPs deste design (ou arraste para cá)</div>
            </div>
            <div class="shrink-0">
              <input type="file" data-extra-file-both="${d.id}" accept=".zip,application/zip,application/x-zip-compressed" multiple class="hidden" />
              <button type="button" data-extra-btn-both="${d.id}" class="px-4 py-2.5 rounded-lg bg-[#faf7f1] hover:bg-[#f3be4f] text-[#17181c] font-black text-xs uppercase tracking-wider transition shadow cursor-pointer inline-flex items-center gap-2">
                <span>📦 Selecionar os Dois ZIPs</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="border border-[#d8d0be] rounded-xl p-3.5 bg-[#faf7f1] flex flex-col justify-between">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-extrabold uppercase tracking-wider text-[#17181c]">ZIP 1 · MOCKUPS (DESIGN #${designNumberLabel})</span>
                <span class="text-xs font-medium text-[#4a463d] truncate max-w-[200px]" title="${mockupText}">${mockupText}</span>
              </div>
              <input type="file" data-extra-file-mockup="${d.id}" accept=".zip,application/zip,application/x-zip-compressed" class="block w-full text-xs text-[#4a463d] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#17181c] file:text-[#faf7f1] hover:file:bg-[#2c2e36] cursor-pointer" />
            </div>

            <div class="border border-[#d8d0be] rounded-xl p-3.5 bg-[#faf7f1] flex flex-col justify-between">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-extrabold uppercase tracking-wider text-[#17181c]">ZIP 2 · FINAL FILES (DESIGN #${designNumberLabel})</span>
                <span class="text-xs font-medium text-[#4a463d] truncate max-w-[200px]" title="${finalText}">${finalText}</span>
              </div>
              <input type="file" data-extra-file-final="${d.id}" accept=".zip,application/zip,application/x-zip-compressed" class="block w-full text-xs text-[#4a463d] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#17181c] file:text-[#faf7f1] hover:file:bg-[#2c2e36] cursor-pointer" />
            </div>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-remove-extra]").forEach(btn => {
      btn.addEventListener("click", () => this.removeExtraDesign(btn.getAttribute("data-remove-extra")));
    });

    container.querySelectorAll("[data-extra-letter]").forEach(inp => {
      inp.addEventListener("input", () => {
        const d = AppState.extraDesigns.find(x => x.id === inp.getAttribute("data-extra-letter"));
        if (d) {
          d.designLetter = inp.value.trim().toUpperCase();
          window.syncHeaderBadgesImmediate();
          this.rebuildAllQueuesIfCached();
        }
      });
    });

    container.querySelectorAll("[data-extra-topwear]").forEach(sel => {
      sel.addEventListener("change", () => {
        const id = sel.getAttribute("data-extra-topwear");
        const d = AppState.extraDesigns.find(x => x.id === id);
        if (d) {
          d.topwearType = sel.value;
          const zipCont = container.querySelector(`[data-extra-zip-container="${id}"]`);
          if (zipCont) zipCont.classList.toggle("hidden", sel.value !== "Centered");
          this.rebuildAllQueuesIfCached();
        }
      });
    });

    container.querySelectorAll("[data-extra-zip-letter]").forEach(inp => {
      inp.addEventListener("input", () => {
        const d = AppState.extraDesigns.find(x => x.id === inp.getAttribute("data-extra-zip-letter"));
        if (d) {
          d.zipUpLetter = inp.value.trim().toUpperCase();
          this.rebuildAllQueuesIfCached();
        }
      });
    });

    container.querySelectorAll("[data-extra-academy]").forEach(inp => {
      inp.addEventListener("input", () => {
        const d = AppState.extraDesigns.find(x => x.id === inp.getAttribute("data-extra-academy"));
        if (d) {
          d.defaultAcademy = inp.value.trim();
          this.rebuildAllQueuesIfCached();
        }
      });
    });

    container.querySelectorAll("[data-extra-btn-both]").forEach(btn => {
      const id = btn.getAttribute("data-extra-btn-both");
      const fileInp = container.querySelector(`[data-extra-file-both="${id}"]`);
      btn.addEventListener("click", () => {
        if (fileInp) {
          fileInp.value = "";
          fileInp.click();
        }
      });
      if (fileInp) {
        fileInp.addEventListener("change", (e) => {
          if (e.target.files?.length > 0) this.assignExtraDesignMultipleZips(id, e.target.files);
        });
      }
    });

    container.querySelectorAll("[data-extra-dropzone]").forEach(dz => {
      const id = dz.getAttribute("data-extra-dropzone");
      dz.addEventListener("dragover", (e) => {
        e.preventDefault();
        dz.classList.add("border-[#f3be4f]");
      });
      dz.addEventListener("dragleave", () => dz.classList.remove("border-[#f3be4f]"));
      dz.addEventListener("drop", (e) => {
        e.preventDefault();
        dz.classList.remove("border-[#f3be4f]");
        if (e.dataTransfer?.files?.length > 0) this.assignExtraDesignMultipleZips(id, e.dataTransfer.files);
      });
    });

    container.querySelectorAll("[data-extra-file-mockup]").forEach(inp => {
      inp.addEventListener("change", (e) => {
        const d = AppState.extraDesigns.find(x => x.id === inp.getAttribute("data-extra-file-mockup"));
        if (d) {
          d.mockupFile = e.target.files[0] || null;
          this.renderExtraDesigns();
        }
      });
    });

    container.querySelectorAll("[data-extra-file-final]").forEach(inp => {
      inp.addEventListener("change", (e) => {
        const d = AppState.extraDesigns.find(x => x.id === inp.getAttribute("data-extra-file-final"));
        if (d) {
          d.finalFile = e.target.files[0] || null;
          this.renderExtraDesigns();
        }
      });
    });
  },

  rebuildAllQueuesIfCached() {
    const allConfigs = AppState.getAllDesignConfigs();
    const hasMainCache = AppState.rawEntriesCache.length > 0;
    const hasExtraCache = AppState.extraDesigns.some(d => d.rawEntriesCache && d.rawEntriesCache.length > 0);
    if (!hasMainCache && !hasExtraCache) return;

    const mergedQueue = [];
    if (hasMainCache) {
      mergedQueue.push(...ZipProcessor.buildProcessingQueue(AppState.rawEntriesCache, allConfigs[0], "d1"));
    }
    AppState.extraDesigns.forEach((d, idx) => {
      if (d.rawEntriesCache && d.rawEntriesCache.length > 0) {
        mergedQueue.push(...ZipProcessor.buildProcessingQueue(d.rawEntriesCache, allConfigs[idx + 1], d.id));
      }
    });
    AppState.processingQueue = mergedQueue;
    this.refreshAllPreviewViews();
  },

  restoreAndLearnExcludedItem(item) {
    const cfg = item.designConfig || AppState.getConfig();
    const sig = VisualMemoryEngine.extractGarmentSignature(item.originalName);
    VisualMemoryEngine.saveCustomRule(sig, null, null, true);

    const reclass = CategoryClassifier.classifyFile(item.originalName, item.relativePath || "", cfg, item.sourceRole, item.visualInfo, true);
    const activeLetter = (cfg.topwearType === "Centered" && reclass.isZipUp) ? (cfg.zipUpLetter || "B").toUpperCase() : cfg.designLetter.toUpperCase();
    const renameRes = RenamingEngine.renameStandardFile(item.originalName, cfg.designNumber, activeLetter);

    item.autoExcluded = false;
    item.included = true;
    item.finalName = renameRes.finalName;
    item.category = reclass.category;
    item.targetFolder = reclass.targetFolder;
    item.isZipUp = reclass.isZipUp;
    item.needsReview = reclass.needsReview;
  },

  openImageModal(itemId) {
    const item = AppState.processingQueue.find((x) => x.id === itemId);
    if (!item) return;
    AppState.activeModalItemId = itemId;
    const availableFolders = AppState.getAllAvailableFolders();
    const folderOptions = availableFolders.includes(item.targetFolder) ? availableFolders : [item.targetFolder, ...availableFolders];

    document.getElementById("modalItemRoleBadge").textContent = item.sourceRole.toUpperCase();
    document.getElementById("modalItemTitle").textContent = item.originalName;
    document.getElementById("modalInputFinalName").value = item.finalName;
    document.getElementById("modalSelectFolder").innerHTML = folderOptions.map(f => `<option value="${f}" ${f === item.targetFolder ? "selected" : ""}>${f}</option>`).join("");
    document.getElementById("modalVisualNoteText").textContent = (item.warnings && item.warnings.join(" | ")) || "Pronto para exportação.";

    const imgEl = document.getElementById("modalImageElement");
    const fallbackEl = document.getElementById("modalNoImageFallback");
    if (item.visualInfo && item.visualInfo.thumbUrl) {
      imgEl.src = item.visualInfo.thumbUrl;
      imgEl.classList.remove("hidden");
      fallbackEl.classList.add("hidden");
    } else {
      imgEl.classList.add("hidden");
      fallbackEl.classList.remove("hidden");
    }

    document.getElementById("imagePreviewModal").classList.remove("hidden");
    document.getElementById("imagePreviewModal").classList.add("flex");
  },

  closeImageModal() {
    document.getElementById("imagePreviewModal").classList.add("hidden");
    document.getElementById("imagePreviewModal").classList.remove("flex");
    AppState.activeModalItemId = null;
  },

  saveModalChanges() {
    if (!AppState.activeModalItemId) return;
    const item = AppState.processingQueue.find((x) => x.id === AppState.activeModalItemId);
    if (item) {
      const newName = document.getElementById("modalInputFinalName").value.trim();
      const newFolder = document.getElementById("modalSelectFolder").value;
      if (newName) item.finalName = newName;
      if (newFolder) {
        item.targetFolder = newFolder;
        item.needsReview = false;
        item.autoExcluded = false;
        item.included = true;
        const sig = VisualMemoryEngine.extractGarmentSignature(item.originalName);
        const colorMatch = newFolder.match(/\/(Black|Darker Colors|Light Colors|White)\//);
        VisualMemoryEngine.saveCustomRule(sig, colorMatch ? colorMatch[1] : null, newFolder, true);
      }
    }
    this.closeImageModal();
    this.refreshAllPreviewViews();
  },

  setProgress(visible, percent = 0, label = "") {
    const container = document.getElementById("progressContainer");
    const cancelBtn = document.getElementById("btnCancelOp");
    if (!visible) {
      container.classList.add("hidden");
      cancelBtn.classList.add("hidden");
      return;
    }
    container.classList.remove("hidden");
    cancelBtn.classList.remove("hidden");
    document.getElementById("progressBar").style.width = `${percent}%`;
    document.getElementById("progressPercent").textContent = `${percent}%`;
    document.getElementById("progressLabel").textContent = label;
  },

  async handleAnalyze() {
    if (!AppState.mockupFile && !AppState.finalFile && AppState.extraZipFiles.length === 0) {
      return alert("Selecione os arquivos ZIP do Design 1.");
    }
    const numVal = document.getElementById("inputDesignNumber").value.trim();
    const letVal = document.getElementById("inputDesignLetter").value.trim();
    if (!numVal || !letVal) {
      return alert("Por favor, digite o Customer / Design # e a Design Letter antes de analisar.");
    }

    for (let i = 0; i < AppState.extraDesigns.length; i++) {
      const d = AppState.extraDesigns[i];
      if (!d.designLetter || !d.designLetter.trim()) {
        return alert(`Por favor, digite a Design Letter do Design #${i + 2} antes de analisar.`);
      }
      if (!d.mockupFile && !d.finalFile && (!d.extraZipFiles || d.extraZipFiles.length === 0)) {
        return alert(`O Design #${i + 2} (${d.designLetter.toUpperCase()}) não possui arquivos ZIP selecionados. Carregue os ZIPs ou remova o design extra.`);
      }
    }

    try {
      ZipProcessor.cancelRequested = false;
      document.getElementById("finalReportSection").classList.add("hidden");
      window.syncHeaderBadgesImmediate();
      const allConfigs = AppState.getAllDesignConfigs();
      const totalDesigns = allConfigs.length;

      const extractForBundle = async (bundle, cfg, designIdx) => {
        const baseStart = Math.round((designIdx / totalDesigns) * 100);
        const span = 100 / totalDesigns;
        const entries = [];
        if (bundle.mockupFile) {
          const m = await ZipProcessor.extractZipEntries(bundle.mockupFile, "Mockup", cfg.enableVisualAI, (p, msg) =>
            this.setProgress(true, Math.round(baseStart + (p * 0.45 * span) / 100), `[#${cfg.designLetter}] ${msg}`)
          );
          entries.push(...m);
        }
        if (bundle.finalFile) {
          const f = await ZipProcessor.extractZipEntries(bundle.finalFile, "Final File", cfg.enableVisualAI, (p, msg) =>
            this.setProgress(true, Math.round(baseStart + ((50 + p * 0.45) * span) / 100), `[#${cfg.designLetter}] ${msg}`)
          );
          entries.push(...f);
        }
        for (const extraZip of (bundle.extraZipFiles || [])) {
          const roleGuess = /final/i.test(extraZip.name) ? "Final File" : "Mockup";
          const extraEntries = await ZipProcessor.extractZipEntries(extraZip, roleGuess, cfg.enableVisualAI);
          entries.push(...extraEntries);
        }
        return entries;
      };

      const mainEntries = await extractForBundle(
        { mockupFile: AppState.mockupFile, finalFile: AppState.finalFile, extraZipFiles: AppState.extraZipFiles },
        allConfigs[0],
        0
      );
      AppState.rawEntriesCache = mainEntries;

      const mergedQueue = [...ZipProcessor.buildProcessingQueue(mainEntries, allConfigs[0], "d1")];

      for (let i = 0; i < AppState.extraDesigns.length; i++) {
        const d = AppState.extraDesigns[i];
        const dEntries = await extractForBundle(d, allConfigs[i + 1], i + 1);
        d.rawEntriesCache = dEntries;
        mergedQueue.push(...ZipProcessor.buildProcessingQueue(dEntries, allConfigs[i + 1], d.id));
      }

      AppState.processingQueue = mergedQueue;
      this.setProgress(false);
      document.getElementById("previewSection").classList.remove("hidden");
      this.refreshAllPreviewViews();
    } catch (err) {
      this.setProgress(false);
      alert(`Erro: ${err.message}`);
    }
  },

  refreshAllPreviewViews() {
    this.renderMetrics();
    this.renderAttentionBox();
    this.renderRemovedFilesBox();
    this.renderUnifiedFolderTree();
    this.renderPreviewTable();
  },

  renderMetrics() {
    const active = AppState.processingQueue.filter((i) => i.included && !i.autoExcluded);
    document.getElementById("metricTotalItems").textContent = active.length;
    document.getElementById("metricActiveFolders").textContent = new Set(active.map(i => i.targetFolder)).size;
    document.getElementById("metricMockups").textContent = active.filter(i => i.sourceRole === "Mockup").length;
    document.getElementById("metricFinalFiles").textContent = active.filter(i => i.sourceRole === "Final File").length;
    document.getElementById("metricAutoRemoved").textContent = AppState.processingQueue.filter(i => i.autoExcluded || !i.included).length;
    document.getElementById("metricNeedsReview").textContent = active.filter(i => i.needsReview).length;
  },

  renderAttentionBox() {
    const pending = AppState.processingQueue.filter((i) => i.included && !i.autoExcluded && i.needsReview);
    const box = document.getElementById("attentionBox");
    const list = document.getElementById("attentionList");
    document.getElementById("attentionCountBadge").textContent = `${pending.length} pendente(s)`;
    if (pending.length === 0) {
      box.classList.add("hidden");
      return;
    }

    const cfg = AppState.getConfig();
    const availableFolders = BreakPointConfig.getStandardFolders(cfg.designNumber, cfg.designLetter, cfg.topwearType, cfg.zipUpLetter);
    box.classList.remove("hidden");
    list.innerHTML = "";

    for (const item of pending) {
      const thumbSrc = item.visualInfo?.thumbUrl || VisualImageInspector.createFallbackPreviewDataUrl(item.originalName, item.sourceRole);
      const folderOptions = availableFolders.includes(item.targetFolder) ? availableFolders : [item.targetFolder, ...availableFolders];
      const card = document.createElement("div");
      card.className = "bg-white border border-[#f5c2be] rounded-xl p-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-sm";
      card.innerHTML = `
        <div class="flex items-center gap-4 w-full lg:w-auto">
          <div class="cursor-pointer shrink-0" data-open-modal="${item.id}" title="Clique na imagem para ampliar">
            <img src="${thumbSrc}" alt="Preview" class="w-20 h-20 rounded-xl object-contain bg-[#faf7f1] border-2 border-[#bf2626]" />
          </div>
          <div class="space-y-1.5 flex-1 min-w-0">
            <div class="font-mono text-xs font-bold text-[#17181c] truncate">${item.finalName}</div>
            <div class="text-xs text-[#bf2626] font-semibold">${item.warnings.join(" | ")}</div>
            <div class="pt-1 flex flex-wrap items-center gap-2">
              <span class="text-xs font-bold text-[#4a463d]">Escolher pasta:</span>
              <select data-att-folder="${item.id}" class="h-9 px-3 rounded-lg bg-[#faf7f1] border-2 border-[#17181c] text-[#17181c] font-mono text-xs font-bold">
                ${folderOptions.map((f) => `<option value="${f}" ${f === item.targetFolder ? "selected" : ""}>${f}</option>`).join("")}
              </select>
            </div>
          </div>
        </div>
        <button type="button" data-approve="${item.id}" class="h-9 px-4 rounded-lg bg-[#1b7a4e] hover:bg-[#15603e] text-white text-xs font-bold shadow-sm cursor-pointer">✓ Confirmar</button>
      `;
      list.appendChild(card);
    }

    list.querySelectorAll("[data-open-modal]").forEach(el => el.addEventListener("click", () => this.openImageModal(el.getAttribute("data-open-modal"))));
    list.querySelectorAll("select[data-att-folder]").forEach(sel => sel.addEventListener("change", () => {
      const it = AppState.processingQueue.find(x => x.id === sel.getAttribute("data-att-folder"));
      if (it) {
        it.targetFolder = sel.value;
        it.needsReview = false;
        this.refreshAllPreviewViews();
      }
    }));
    list.querySelectorAll("[data-approve]").forEach(btn => btn.addEventListener("click", () => {
      const it = AppState.processingQueue.find(x => x.id === btn.getAttribute("data-approve"));
      if (it) {
        it.needsReview = false;
        this.refreshAllPreviewViews();
      }
    }));
  },

  renderRemovedFilesBox() {
    const removed = AppState.processingQueue.filter(i => i.autoExcluded);
    const box = document.getElementById("removedFilesBox");
    const list = document.getElementById("removedFilesList");
    document.getElementById("removedCountBadge").textContent = `${removed.length} removidos`;
    if (removed.length === 0) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    list.innerHTML = removed.map(item => {
      const thumbSrc = item.visualInfo?.thumbUrl || VisualImageInspector.createFallbackPreviewDataUrl(item.originalName, item.sourceRole);
      return `
        <div class="bg-[#faf7f1] border border-[#dcd3c0] rounded-lg p-2.5 flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <img src="${thumbSrc}" alt="thumb" data-open-modal="${item.id}" class="w-12 h-12 rounded-lg object-contain bg-white border border-[#cfc6b4] cursor-pointer shrink-0" />
            <div class="min-w-0">
              <div class="font-mono text-xs font-bold text-[#17181c] truncate" title="${item.originalName}">${item.originalName}</div>
              <div class="text-[11px] text-[#785212] truncate">${item.excludeReason}</div>
            </div>
          </div>
          <button type="button" data-restore="${item.id}" class="px-2.5 py-1.5 bg-[#17181c] text-white text-[11px] font-bold rounded-md cursor-pointer shrink-0">Restaurar</button>
        </div>
      `;
    }).join("");
    list.querySelectorAll("[data-open-modal]").forEach(el => el.addEventListener("click", () => this.openImageModal(el.getAttribute("data-open-modal"))));
    list.querySelectorAll("[data-restore]").forEach(btn => btn.addEventListener("click", () => {
      const it = AppState.processingQueue.find(x => x.id === btn.getAttribute("data-restore"));
      if (it) {
        this.restoreAndLearnExcludedItem(it);
        this.refreshAllPreviewViews();
      }
    }));
  },

  renderUnifiedFolderTree() {
    const container = document.getElementById("unifiedTreeContainer");
    const showEmpty = document.getElementById("chkShowEmptyFolders").checked;
    const cfg = AppState.getConfig();
    const stdFolders = AppState.getAllAvailableFolders();
    const map = new Map();
    stdFolders.forEach(f => map.set(f, []));
    AppState.processingQueue.filter(x => x.included && !x.autoExcluded).forEach(i => {
      if (!map.has(i.targetFolder)) map.set(i.targetFolder, []);
      map.get(i.targetFolder).push(i);
    });

    const activeFolderCount = Array.from(map.values()).filter(arr => arr.length > 0).length;
    document.getElementById("folderTreeSubtitle").textContent = cfg.onlyCreateActiveFolders
      ? `Upload Parcial Inteligente ativo: criando no ZIP somente as ${activeFolderCount} pasta(s) que possuem arquivos.`
      : `Modo Estrutura Completa: criando todas as ${stdFolders.length} pastas padrão.`;

    container.innerHTML = "";
    for (const [folder, items] of map.entries()) {
      if (!showEmpty && items.length === 0) continue;
      container.innerHTML += `
        <div class="bg-[#faf7f1] border border-[#dcd3c0] rounded-xl p-3.5 space-y-2">
          <div class="flex items-center justify-between border-b border-[#dcd3c0] pb-2">
            <span class="font-mono text-xs font-extrabold text-[#17181c] truncate">📁 ${folder}</span>
            <span class="text-[11px] px-2 py-0.5 rounded-full bg-[#17181c] text-[#faf7f1] font-bold">${items.length} arq.</span>
          </div>
          <div class="max-h-40 overflow-y-auto space-y-1 custom-scroll">
            ${items.map(i => `<div class="text-xs font-mono text-[#17181c] truncate">↳ ${i.finalName}</div>`).join("")}
          </div>
        </div>
      `;
    }
  },

  renderPreviewTable() {
    const tbody = document.getElementById("previewTableBody");
    const search = document.getElementById("inputSearchTable").value.trim().toLowerCase();
    const statusFilter = document.getElementById("selectFilterStatus").value;
    const availableFolders = AppState.getAllAvailableFolders();

    const filtered = AppState.processingQueue.filter((item) => {
      if (statusFilter === "ACTIVE" && (!item.included || item.autoExcluded)) return false;
      if (statusFilter === "REVIEW" && (!item.needsReview || item.autoExcluded)) return false;
      if (statusFilter === "REMOVED" && !item.autoExcluded && item.included) return false;
      if (statusFilter === "MOCKUP" && (item.sourceRole !== "Mockup" || item.autoExcluded)) return false;
      if (statusFilter === "FINAL" && (item.sourceRole !== "Final File" || item.autoExcluded)) return false;
      if (statusFilter === "ZIPUP" && (!item.isZipUp || item.autoExcluded)) return false;
      if (search && !`${item.originalName} ${item.finalName} ${item.targetFolder}`.toLowerCase().includes(search)) return false;
      return true;
    });

    tbody.innerHTML = filtered.map(item => {
      const folderOptions = availableFolders.includes(item.targetFolder) ? availableFolders : [item.targetFolder, ...availableFolders];
      const thumbSrc = item.visualInfo?.thumbUrl || VisualImageInspector.createFallbackPreviewDataUrl(item.originalName, item.sourceRole);
      let statusHtml = `<span class="inline-flex items-center px-3 h-7 rounded-full bg-[#e3f3eb] text-[#15603e] font-bold text-[11px]">✓ Pronto</span>`;
      if (item.autoExcluded) statusHtml = `<span class="inline-flex items-center px-2.5 h-7 rounded bg-[#fce8e6] text-[#bf2626] font-bold text-[11px]">🗑️ Removido</span>`;
      else if (item.needsReview) statusHtml = `<span class="inline-flex items-center px-2.5 h-7 rounded bg-[#fce8e6] text-[#bf2626] font-bold text-[11px]">⚠️ Revisar</span>`;

      return `
        <tr class="hover:bg-[#faf7f1] transition">
          <td class="py-3 px-4 align-middle">
            <div class="w-14 h-14 cursor-pointer rounded-xl overflow-hidden border border-[#cfc6b4] bg-white flex items-center justify-center" data-open-modal="${item.id}">
              <img src="${thumbSrc}" class="w-full h-full object-contain" />
            </div>
          </td>
          <td class="py-3 px-4 align-middle">
            <div class="h-5 flex items-center gap-1.5 mb-1 overflow-hidden">
              <span class="px-1.5 py-0.5 rounded font-extrabold text-[10px] uppercase leading-none ${item.sourceRole === "Mockup" ? "bg-[#e6effd] text-[#1e40af]" : "bg-[#e3f3eb] text-[#15603e]"}">${item.sourceRole}</span>
              ${item.isZipUp ? `<span class="px-1.5 py-0.5 rounded bg-[#17181c] text-[#f3be4f] text-[10px] font-bold uppercase leading-none">Zip Up</span>` : ""}
              <span class="font-mono text-[11px] text-[#4a463d] truncate">${item.originalName}</span>
            </div>
            <input type="text" data-edit-name="${item.id}" value="${item.finalName}" class="w-full h-9 px-3 rounded-lg bg-[#faf7f1] border border-[#cfc6b4] text-xs font-mono font-bold" />
          </td>
          <td class="py-3 px-4 align-middle">
            <div class="h-5 flex items-center mb-1"><span class="text-[10px] font-bold uppercase text-[#78716c] truncate">Categoria: ${item.category}</span></div>
            <select data-edit-folder="${item.id}" class="w-full h-9 px-3 rounded-lg bg-[#faf7f1] border border-[#cfc6b4] text-xs font-mono font-bold">
              ${folderOptions.map(f => `<option value="${f}" ${f === item.targetFolder ? "selected" : ""}>${f}</option>`).join("")}
            </select>
          </td>
          <td class="py-3 px-4 align-middle"><div class="h-5 mb-1"></div><div class="h-9 flex items-center">${statusHtml}</div></td>
          <td class="py-3 px-4 align-middle text-right">
            <div class="h-5 mb-1"></div>
            <button type="button" data-toggle-include="${item.id}" class="h-9 px-3.5 rounded-lg bg-[#17181c] text-white text-xs font-bold cursor-pointer">
              ${item.included && !item.autoExcluded ? "Ignorar" : "✓ Restaurar"}
            </button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-open-modal]").forEach(el => el.addEventListener("click", () => this.openImageModal(el.getAttribute("data-open-modal"))));
    tbody.querySelectorAll("[data-edit-name]").forEach(inp => inp.addEventListener("change", () => {
      const it = AppState.processingQueue.find(x => x.id === inp.getAttribute("data-edit-name"));
      if (it) {
        it.finalName = inp.value.trim();
        this.renderUnifiedFolderTree();
      }
    }));
    tbody.querySelectorAll("[data-edit-folder]").forEach(sel => sel.addEventListener("change", () => {
      const it = AppState.processingQueue.find(x => x.id === sel.getAttribute("data-edit-folder"));
      if (it) {
        it.targetFolder = sel.value;
        it.needsReview = false;
        it.autoExcluded = false;
        it.included = true;
        this.refreshAllPreviewViews();
      }
    }));
    tbody.querySelectorAll("[data-toggle-include]").forEach(btn => btn.addEventListener("click", () => {
      const it = AppState.processingQueue.find(x => x.id === btn.getAttribute("data-toggle-include"));
      if (it) {
        if (it.autoExcluded) this.restoreAndLearnExcludedItem(it);
        else it.included = !it.included;
        this.refreshAllPreviewViews();
      }
    }));
  },

  setExportZipProgress(visible, percent = 0, label = "", startTime = null) {
    const container = document.getElementById("exportZipProgressContainer");
    if (!container) return;
    if (!visible) {
      container.classList.add("hidden");
      return;
    }
    container.classList.remove("hidden");
    document.getElementById("exportZipProgressBar").style.width = `${percent}%`;
    document.getElementById("exportZipProgressPercent").textContent = `${percent}%`;
    document.getElementById("exportZipProgressLabel").textContent = label || "Gerando ZIP...";

    const etaBadge = document.getElementById("exportZipEtaBadge");
    if (etaBadge) {
      if (percent >= 100) {
        etaBadge.textContent = "✓ Pronto!";
      } else if (startTime && percent >= 4) {
        const elapsedSec = (performance.now() - startTime) / 1000;
        if (elapsedSec > 0.15) {
          const totalEstSec = elapsedSec / (percent / 100);
          const remSec = Math.max(1, Math.ceil(totalEstSec - elapsedSec));
          if (remSec >= 60) {
            const mins = Math.floor(remSec / 60);
            const secs = remSec % 60;
            etaBadge.textContent = `⏱️ Falta ~${mins}m ${secs}s`;
          } else {
            etaBadge.textContent = `⏱️ Falta ~${remSec}s`;
          }
        } else {
          etaBadge.textContent = "⏱️ Calculando...";
        }
      } else {
        etaBadge.textContent = "⏱️ Calculando...";
      }
    }
  },

  async handleConfirmExport() {
    const btn = document.getElementById("btnConfirmProcess");
    const origBtnText = btn.innerHTML;
    const startTime = performance.now();
    try {
      btn.disabled = true;
      btn.innerHTML = "⏳ Gerando ZIP...";
      this.setExportZipProgress(true, 2, "Iniciando empacotamento...", startTime);
      await new Promise((r) => setTimeout(r, 20));

      const res = await ZipProcessor.buildUnifiedExportZip(
        AppState.processingQueue,
        AppState.getAllDesignConfigs(),
        (p, msg) => this.setExportZipProgress(true, p, msg, startTime)
      );
      AppState.lastExportResult = res;
      this.setExportZipProgress(true, 100, "ZIP finalizado com sucesso!", startTime);
      setTimeout(() => this.setExportZipProgress(false), 1200);

      document.getElementById("finalReportSection").classList.remove("hidden");
      document.getElementById("reportSummaryGrid").innerHTML = `
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[11px] font-bold uppercase text-[#4a463d]">Arquivos Exportados</div><div class="text-2xl font-black text-[#15603e]">${AppState.processingQueue.filter(i => i.included && !i.autoExcluded).length}</div></div>
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[11px] font-bold uppercase text-[#4a463d]">Pastas Criadas</div><div class="text-2xl font-black text-[#17181c]">${res.createdFolders.length}</div></div>
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[11px] font-bold uppercase text-[#4a463d]">Removidos</div><div class="text-2xl font-black text-[#b45309]">${AppState.processingQueue.filter(i => i.autoExcluded || !i.included).length}</div></div>
        <div class="bg-[#faf7f1] border border-[#e2dac9] rounded-xl p-3.5"><div class="text-[11px] font-bold uppercase text-[#4a463d]">Integridade</div><div class="text-2xl font-black text-[#1e40af]">100% CRC32</div></div>
      `;
      document.getElementById("reportLogContainer").innerHTML = res.integrityLogs.map(l => `<div><span class="text-[#15603e] font-bold">[OK CRC32:${l.crc32}]</span> ${l.fullZipPath}</div>`).join("");
      document.getElementById("finalReportSection").scrollIntoView({ behavior: "smooth" });
    } catch (e) {
      this.setExportZipProgress(false);
      alert(e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = origBtnText;
    }
  },

  triggerBlobDownload() {
    if (!AppState.lastExportResult?.blob) return;
    const allCfgs = AppState.getAllDesignConfigs();
    const num = allCfgs[0].designNumber;
    const lettersPart = allCfgs.map(c => c.designLetter).join("_");
    const url = URL.createObjectURL(AppState.lastExportResult.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BreakPoint_#${num}_${lettersPart}_Organizado.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  },

  handleReset() {
    AppState.mockupFile = null;
    AppState.finalFile = null;
    AppState.extraZipFiles = [];
    AppState.rawEntriesCache = [];
    AppState.extraDesigns = [];
    AppState.extraDesignCounter = 1;
    AppState.processingQueue = [];
    AppState.lastExportResult = null;
    this.renderExtraDesigns();
    document.getElementById("inputDesignNumber").value = "";
    document.getElementById("inputDesignLetter").value = "";
    document.getElementById("inputZipUpLetter").value = "";
    document.getElementById("inputDefaultAcademy").value = "";
    document.getElementById("fileMockupZip").value = "";
    document.getElementById("fileFinalZip").value = "";
    document.getElementById("fileBothZips").value = "";
    document.getElementById("badgeBothZipsStatus").classList.add("hidden");
    document.getElementById("statusMockupZip").textContent = "Nenhum arquivo selecionado";
    document.getElementById("statusFinalZip").textContent = "Nenhum arquivo selecionado";
    document.getElementById("previewSection").classList.add("hidden");
    document.getElementById("attentionBox").classList.add("hidden");
    document.getElementById("removedFilesBox").classList.add("hidden");
    document.getElementById("finalReportSection").classList.add("hidden");
    window.syncHeaderBadgesImmediate();
  },

  // =========================================================================
  // CONTROLADOR DO MÓDULO: RELATÓRIO DE ESTOQUE SHOPIFY (INVENTORY REPORT)
  // =========================================================================
  bindInventoryReportEvents() {
    const invInput = document.getElementById("invInputInventoryFile");
    const tagsInput = document.getElementById("invInputTagsFile");
    const bothInput = document.getElementById("invFileBoth");

    document.getElementById("btnInvPickInventory").addEventListener("click", () => {
      invInput.value = "";
      invInput.click();
    });
    invInput.addEventListener("change", (e) => {
      if (e.target.files?.[0]) {
        this.setInventoryReportFile("inventory", e.target.files[0]);
      }
    });

    document.getElementById("btnInvPickTags").addEventListener("click", () => {
      tagsInput.value = "";
      tagsInput.click();
    });
    tagsInput.addEventListener("change", (e) => {
      if (e.target.files?.[0]) {
        this.setInventoryReportFile("tags", e.target.files[0]);
      }
    });

    document.getElementById("btnInvSelectBoth").addEventListener("click", () => {
      bothInput.value = "";
      bothInput.click();
    });
    bothInput.addEventListener("change", (e) => {
      if (e.target.files?.length > 0) {
        this.assignMultipleInventoryFiles(e.target.files);
      }
    });

    const dropzone = document.getElementById("invDropzoneBoth");
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("border-[#f3be4f]");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("border-[#f3be4f]"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("border-[#f3be4f]");
      if (e.dataTransfer?.files?.length > 0) {
        this.assignMultipleInventoryFiles(e.dataTransfer.files);
      }
    });

    const thresholdInput = document.getElementById("invInputThreshold");
    const syncThresholdBadge = () => {
      const val = Math.max(0, parseInt(thresholdInput.value, 10) || 0);
      thresholdInput.value = val;
      const badge = document.getElementById("invHeaderBadgeThreshold");
      if (badge) badge.textContent = `≤ ${val}`;
    };

    document.getElementById("btnInvThresholdMinus").addEventListener("click", () => {
      const cur = parseInt(thresholdInput.value, 10) || 0;
      thresholdInput.value = Math.max(0, cur - 1);
      syncThresholdBadge();
    });
    document.getElementById("btnInvThresholdPlus").addEventListener("click", () => {
      const cur = parseInt(thresholdInput.value, 10) || 0;
      thresholdInput.value = Math.max(0, cur + 1);
      syncThresholdBadge();
    });
    thresholdInput.addEventListener("input", syncThresholdBadge);
    thresholdInput.addEventListener("change", syncThresholdBadge);

    document.getElementById("btnInvGenerateReport").addEventListener("click", () => this.handleGenerateInventoryReport());
    document.getElementById("btnInvResetAll").addEventListener("click", () => this.handleResetInventoryReport());
    document.getElementById("btnInvDownloadAgain").addEventListener("click", () => this.triggerInventoryBlobDownload());

    document.getElementById("invSearchTable").addEventListener("input", () => this.renderInventoryPreviewTable());
    document.getElementById("invFilterRep").addEventListener("change", () => this.renderInventoryPreviewTable());
    document.getElementById("invFilterSync").addEventListener("change", () => this.renderInventoryPreviewTable());
  },

  setInventoryReportFile(role, file) {
    if (role === "inventory") {
      AppState.invInventoryFile = file;
      document.getElementById("invDisplayInventoryPath").value = file ? file.name : "";
      const st = document.getElementById("invStatusInventoryFile");
      st.textContent = file ? `✓ Carregado` : "Pendente";
      st.className = file ? "text-[11px] font-bold text-[#15603e]" : "text-[11px] font-semibold text-[#4a463d]";
    } else {
      AppState.invTagsFile = file;
      document.getElementById("invDisplayTagsPath").value = file ? file.name : "";
      const st = document.getElementById("invStatusTagsFile");
      st.textContent = file ? `✓ Carregado` : "Pendente";
      st.className = file ? "text-[11px] font-bold text-[#15603e]" : "text-[11px] font-semibold text-[#4a463d]";
    }
    const bothBadge = document.getElementById("invBadgeBothStatus");
    if (AppState.invInventoryFile && AppState.invTagsFile) {
      bothBadge.classList.remove("hidden");
    } else {
      bothBadge.classList.add("hidden");
    }
  },

  async assignMultipleInventoryFiles(fileList) {
    const validFiles = Array.from(fileList || []).filter((f) => /\.(csv|xlsx|xls)$/i.test(f.name));
    if (validFiles.length === 0) {
      return alert("Selecione planilhas válidas nos formatos .csv, .xlsx ou .xls.");
    }

    if (validFiles.length === 1) {
      const f = validFiles[0];
      try {
        const parsed = await InventoryReportEngine.readAnyFile(f);
        if (parsed.columns.includes(InventoryReportEngine.QTY_COLUMN)) {
          this.setInventoryReportFile("inventory", f);
        } else if (parsed.columns.includes("Tags")) {
          this.setInventoryReportFile("tags", f);
        } else if (/product|tag/i.test(f.name)) {
          this.setInventoryReportFile("tags", f);
        } else {
          this.setInventoryReportFile("inventory", f);
        }
      } catch (_) {
        if (/product|tag/i.test(f.name)) this.setInventoryReportFile("tags", f);
        else this.setInventoryReportFile("inventory", f);
      }
      return;
    }

    let invCandidate = null;
    let tagsCandidate = null;
    const remaining = [];

    for (const f of validFiles) {
      try {
        const parsed = await InventoryReportEngine.readAnyFile(f);
        if (!invCandidate && parsed.columns.includes(InventoryReportEngine.QTY_COLUMN)) {
          invCandidate = f;
        } else if (!tagsCandidate && parsed.columns.includes("Tags")) {
          tagsCandidate = f;
        } else {
          remaining.push(f);
        }
      } catch (_) {
        remaining.push(f);
      }
    }

    for (const f of remaining) {
      const lower = f.name.toLowerCase();
      if (!invCandidate && (lower.includes("inventory") || lower.includes("estoque"))) {
        invCandidate = f;
      } else if (!tagsCandidate && (lower.includes("product") || lower.includes("tag"))) {
        tagsCandidate = f;
      } else if (!invCandidate) {
        invCandidate = f;
      } else if (!tagsCandidate) {
        tagsCandidate = f;
      }
    }

    if (invCandidate) this.setInventoryReportFile("inventory", invCandidate);
    if (tagsCandidate) this.setInventoryReportFile("tags", tagsCandidate);
  },

  async handleGenerateInventoryReport() {
    if (!AppState.invInventoryFile || !AppState.invTagsFile) {
      alert("Selecione os dois relatórios antes de continuar.");
      return;
    }

    const btn = document.getElementById("btnInvGenerateReport");
    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span>⏳ Processando...</span>`;

    try {
      const thresholdVal = Math.max(0, parseInt(document.getElementById("invInputThreshold").value, 10) || 0);
      const incomingText = document.getElementById("invIncomingTextarea").value || "";

      const result = await InventoryReportEngine.processFiles(
        AppState.invInventoryFile,
        AppState.invTagsFile,
        thresholdVal,
        incomingText
      );

      const blob = await InventoryReportEngine.buildWorkbookBlob(result.rows);
      const stem = AppState.invInventoryFile.name.replace(/\.[^/.]+$/, "");
      const outFilename = `relatorio_estoque_${stem}.xlsx`;

      AppState.invLastRows = result.rows;
      AppState.invLastBlob = blob;
      AppState.invLastFilename = outFilename;

      // Atualiza os KPIs e a tabela de preview
      document.getElementById("invMetricFinalCount").textContent = result.stats.finalCount;
      document.getElementById("invMetricSyncYes").textContent = result.stats.syncYesCount;
      document.getElementById("invMetricSyncNo").textContent = result.stats.syncNoCount;
      document.getElementById("invMetricExcludedRules").textContent = result.stats.excludedByRuleCount;
      document.getElementById("invMetricExcludedIncoming").textContent = result.stats.excludedByIncomingCount;
      document.getElementById("invMetricExcludedQty").textContent = result.stats.excludedByQtyCount;

      document.getElementById("invStatusHeadline").textContent = `✅ Pronto! ${result.rows.length} produtos no relatório final.`;
      document.getElementById("invStatusFilename").textContent = `Arquivo gerado: ${outFilename}`;
      document.getElementById("invStatusBanner").classList.remove("hidden");
      document.getElementById("invPreviewSection").classList.remove("hidden");

      this.renderInventoryPreviewTable();
      window.scrollTo({ top: 0, behavior: "smooth" });
      this.triggerInventoryBlobDownload();
    } catch (err) {
      console.error(err);
      alert(`Erro ao processar:\n${err.message || err}`);
    } finally {
      btn.disabled = false;
      btn.innerHTML = origText;
    }
  },

  triggerInventoryBlobDownload() {
    if (!AppState.invLastBlob) return;
    const url = URL.createObjectURL(AppState.invLastBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = AppState.invLastFilename || "relatorio_estoque.xlsx";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  },

  renderInventoryPreviewTable() {
    const tbody = document.getElementById("invPreviewTableBody");
    const search = (document.getElementById("invSearchTable").value || "").trim().toLowerCase();
    const repFilter = document.getElementById("invFilterRep").value;
    const syncFilter = document.getElementById("invFilterSync").value;

    const filtered = AppState.invLastRows.filter((row) => {
      if (repFilter !== "ALL") {
        if (repFilter === "NONE" && row["Sales Rep"]) return false;
        if (repFilter !== "NONE" && row["Sales Rep"] !== repFilter) return false;
      }
      if (syncFilter !== "ALL" && row["Registered in the APP Inv Sync"] !== syncFilter) {
        return false;
      }
      if (search) {
        const hay = `${row["Title"]} ${row["Tags"]} ${row["Sales Rep"] || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const escapeHtml = (str) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const darkTextReps = new Set(["Tony", "Brandon", "Gomes", "Victor", "Rossina"]);

    tbody.innerHTML = filtered
      .map((row) => {
        const rep = row["Sales Rep"];
        const repHex = rep && InventoryReportEngine.REP_COLORS[rep] ? `#${InventoryReportEngine.REP_COLORS[rep]}` : "";
        const repTextColor = rep && !darkTextReps.has(rep) ? "#ffffff" : "#17181c";
        const status = row["Registered in the APP Inv Sync"];
        const statusHex = `#${InventoryReportEngine.STATUS_COLORS[status] || "FFFFFF"}`;

        return `
          <tr class="hover:bg-[#faf7f1] transition">
            <td class="py-2.5 px-4 font-medium text-[#17181c] border-r border-[#efe9dc]">${escapeHtml(row["Title"])}</td>
            <td class="py-2.5 px-4 font-mono text-[11px] border-r border-[#efe9dc]" style="${repHex ? `background-color: ${repHex}; color: ${repTextColor};` : "color: #17181c;"}">
              <div class="flex items-center justify-between gap-2">
                <span class="break-words">${escapeHtml(row["Tags"])}</span>
                ${rep ? `<span class="px-2 py-0.5 rounded bg-black/20 text-[10px] font-bold uppercase shrink-0">${escapeHtml(rep)}</span>` : ""}
              </div>
            </td>
            <td class="py-2.5 px-4 font-mono font-bold text-center text-[#17181c] border-r border-[#efe9dc]">${row["Variant Inventory Qty"]}</td>
            <td class="py-2.5 px-4 font-mono font-extrabold text-center text-[#17181c]" style="background-color: ${statusHex};">${status}</td>
          </tr>
        `;
      })
      .join("");
  },

  handleResetInventoryReport() {
    AppState.invInventoryFile = null;
    AppState.invTagsFile = null;
    AppState.invLastRows = [];
    AppState.invLastBlob = null;
    document.getElementById("invInputInventoryFile").value = "";
    document.getElementById("invInputTagsFile").value = "";
    document.getElementById("invFileBoth").value = "";
    document.getElementById("invDisplayInventoryPath").value = "";
    document.getElementById("invDisplayTagsPath").value = "";
    document.getElementById("invStatusInventoryFile").textContent = "Pendente";
    document.getElementById("invStatusInventoryFile").className = "text-[11px] font-semibold text-[#4a463d]";
    document.getElementById("invStatusTagsFile").textContent = "Pendente";
    document.getElementById("invStatusTagsFile").className = "text-[11px] font-semibold text-[#4a463d]";
    document.getElementById("invBadgeBothStatus").classList.add("hidden");
    document.getElementById("invInputThreshold").value = InventoryReportEngine.QTY_THRESHOLD;
    document.getElementById("invHeaderBadgeThreshold").textContent = `≤ ${InventoryReportEngine.QTY_THRESHOLD}`;
    document.getElementById("invIncomingTextarea").value = "";
    document.getElementById("invStatusBanner").classList.add("hidden");
    document.getElementById("invPreviewSection").classList.add("hidden");
  },

  // =========================================================================
  // CONTROLADOR DO MODAL DE ATUALIZAÇÃO AUTOMÁTICA (PADRÃO BREAK POINT)
  // =========================================================================
  bindAutoUpdateEvents() {
    const modal = document.getElementById("autoUpdateModal");
    if (!modal) return;

    const badge = document.getElementById("updateModalBadge");
    const versionTag = document.getElementById("updateModalVersionTag");
    const headline = document.getElementById("updateModalHeadline");
    const desc = document.getElementById("updateModalDescription");
    const progressBox = document.getElementById("updateModalProgressBox");
    const progressText = document.getElementById("updateModalProgressText");
    const progressPct = document.getElementById("updateModalProgressPct");
    const progressBar = document.getElementById("updateModalProgressBar");
    const btnLater = document.getElementById("btnUpdateLater");
    const btnConfirm = document.getElementById("btnUpdateConfirm");
    const btnInstallNow = document.getElementById("btnUpdateInstallNow");

    const closeUpdateModal = () => {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    };

    btnLater.addEventListener("click", closeUpdateModal);

    btnConfirm.addEventListener("click", () => {
      btnConfirm.classList.add("hidden");
      btnLater.textContent = "Ocultar";
      progressBox.classList.remove("hidden");
      progressText.textContent = "Iniciando download da atualização...";
      progressPct.textContent = "0%";
      progressBar.style.width = "0%";
      if (window.bpUpdater?.startDownload) {
        window.bpUpdater.startDownload();
      }
    });

    btnInstallNow.addEventListener("click", () => {
      btnInstallNow.disabled = true;
      btnInstallNow.innerHTML = "<span>⏳ Reiniciando...</span>";
      if (window.bpUpdater?.quitAndInstall) {
        window.bpUpdater.quitAndInstall();
      }
    });

    if (window.bpUpdater) {
      window.bpUpdater.onUpdateAvailable((data) => {
        const ver = data?.version || "Nova";
        versionTag.textContent = `v${ver}`;
        badge.textContent = "NOVA ATUALIZAÇÃO DISPONÍVEL";
        headline.textContent = `A versão ${ver} do Break Point está disponível!`;
        desc.textContent = "Deseja baixar e instalar a atualização automaticamente agora? O processo é rápido e mantém todas as suas configurações.";
        progressBox.classList.add("hidden");
        btnConfirm.classList.remove("hidden");
        btnInstallNow.classList.add("hidden");
        btnLater.textContent = "Mais Tarde";
        modal.classList.remove("hidden");
        modal.classList.add("flex");
      });

      window.bpUpdater.onDownloadProgress((prog) => {
        const pct = Math.min(100, Math.max(0, prog?.percent || 0));
        progressBox.classList.remove("hidden");
        const mbDone = prog?.transferred ? (prog.transferred / 1024 / 1024).toFixed(1) : null;
        const mbTotal = prog?.total ? (prog.total / 1024 / 1024).toFixed(1) : null;
        progressText.textContent = mbDone && mbTotal
          ? `Baixando pacote (${mbDone} MB / ${mbTotal} MB)...`
          : "Baixando pacote de atualização...";
        progressPct.textContent = `${pct}%`;
        progressBar.style.width = `${pct}%`;
      });

      window.bpUpdater.onUpdateDownloaded((data) => {
        const ver = data?.version || "";
        badge.textContent = "✓ ATUALIZAÇÃO PRONTA";
        headline.textContent = `Versão ${ver} baixada com sucesso!`;
        desc.textContent = "O aplicativo será reiniciado agora para concluir a instalação da nova versão.";
        progressBar.style.width = "100%";
        progressPct.textContent = "100%";
        progressText.textContent = "Download concluído!";
        btnConfirm.classList.add("hidden");
        btnInstallNow.classList.remove("hidden");
        btnLater.textContent = "Depois";
        modal.classList.remove("hidden");
        modal.classList.add("flex");
      });
    }
  }
};

window.addEventListener("DOMContentLoaded", () => UIController.init());
