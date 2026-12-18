// A small work-along guide: users keep their own sheet and files throughout.
const content = {
  fr: {
    start: "Visite guidée", close: "Fermer la visite", back: "Précédent", next: "Suivant", done: "Terminer",
    progress: "Étape {step} sur {total}", show: "Aller à la commande indiquée", reference: "Repères et questions fréquentes",
    intro: "Ouvrez la rubrique qui vous intéresse. La visite guidée reste disponible séparément dans l’en-tête.",
    steps: [
      ["Choisir le format", "Choisissez la taille du badge fini : 25, 32 ou 58 mm. Pour le format actuel, la découpe mesure {cut} mm et le cercle intérieur de sécurité {safe} mm. La planche A4 s’adapte au format."],
      ["Ajouter vos visuels", "Déposez des PNG, JPEG, WebP ou PDF dans la bibliothèque, ou cliquez sur Ajouter des visuels. Agrandissez la galerie pour parcourir plus de vignettes ou rechercher un visuel."],
      ["Composer les exemplaires", "Cliquez sur un cercle puis sur un visuel, ou glissez la vignette dans le cercle. Pour un lot, indiquez les quantités puis ajoutez-les à la planche ou choisissez de la remplacer. Les compteurs utilisés reviennent à zéro."],
      ["Cadrer et remplir le fond", "Sélectionnez un cercle rempli, puis Cadrer et vérifier. Gardez le texte et les détails dans le cercle intérieur. Si le visuel laisse une marge, activez Remplir le fond jusqu’à la découpe et choisissez une couleur. Enregistrer le cadrage mémorise aussi le fond pour ce format."],
      ["Imprimer à la taille exacte", "Enregistrez le PDF ou choisissez Imprimer. Dans la fenêtre d’impression : A4 portrait, marges Aucune, échelle personnalisée 100 %, une page par feuille, en-têtes désactivés. Mesurez la barre de 50 mm avant de découper."],
      ["Conserver votre bibliothèque", "Ouvrez Réglages pour sauvegarder les originaux, les cadrages et les planches. Vous pouvez aussi y importer une sauvegarde, vérifier le stockage et rechercher une mise à jour."],
    ],
    faqs: [
      ["start", "Comment commencer ?", "Choisissez un format, ajoutez un fichier, puis glissez sa vignette vers un cercle. Vous pouvez aussi sélectionner le cercle puis cliquer sur la vignette. Visite guidée, dans l’en-tête, explique les étapes une par une."],
      ["zones", "Quels éléments doivent rester dans les cercles ?", "Le cercle extérieur est la découpe ; le fond doit le couvrir. Le cercle de la face indique le badge fini. Gardez le texte, les visages et les détails essentiels dans le cercle intérieur de sécurité : 19 mm pour un badge de 25 mm, 26 mm pour 32 mm, 50 mm pour 58 mm. Vérifiez visuellement : l’outil ne reconnaît pas les textes ou les détails importants."],
      ["copies", "Comment préparer plusieurs exemplaires ou plusieurs pages ?", "Indiquez les quantités sous les vignettes. Ajoutez-les à la planche pour remplir les cercles libres, ou remplacez la planche du format actif. Des pages sont créées si nécessaire et les compteurs utilisés reviennent à zéro. Utilisez les flèches de navigation pour changer de page."],
      ["slots", "Comment copier ou vider un cercle ?", "Copier, Coller et Vider ce cercle se trouvent au-dessus de la planche. La copie reprend le visuel, son cadrage et son fond. Le + près d’un cercle rempli duplique le visuel vers le prochain cercle libre. Vider la planche, à côté d’Annuler et Rétablir, vide toutes les pages du format de badge actif. Utilisez Annuler pour récupérer la planche."],
      ["framing", "Pourquoi enregistrer le cadrage et appliquer aux exemplaires ?", "Enregistrer le cadrage mémorise le zoom, la position et le fond de découpe pour cette taille de badge. Les futurs exemplaires les réutilisent. Appliquer aux exemplaires met aussi à jour les copies déjà placées. Sans enregistrement, votre ajustement reste propre à l’exemplaire modifié."],
      ["background", "Comment couvrir la marge autour de mon visuel ?", "Dans les commandes du cercle ou Cadrer et vérifier, activez Remplir le fond jusqu’à la découpe. Choisissez une couleur ou prélevez-la dans le visuel. Le fond couvre les zones laissées libres par le visuel jusqu’au cercle de découpe, sur la planche, le PDF et l’impression."],
      ["quality", "Mon visuel sera-t-il net à l’impression ?", "La cible est 300 ppp effectifs à la taille imprimée, en tenant compte du zoom. Une source plus grande ou un cadrage moins agrandi peut aider. Si vous réduisez le visuel, vous pouvez remplir la marge avec un fond de découpe. Contrôlez aussi le contraste et les petits caractères."],
      ["printing", "Quels réglages utiliser pour imprimer ?", "A4 portrait (210 × 297 mm), marges Aucune, échelle personnalisée 100 % plutôt que Par défaut, une page par feuille, en-têtes et pieds de page désactivés. Letter est plus court qu’A4 et peut réduire les badges ou reporter la barre sur une autre page. Mesurez la barre de 50 mm. L’application ne peut pas imposer les réglages de l’imprimante. Le PDF propre évite les guides internes ; l’épreuve les conserve pour vérification."],
      ["library", "Où sont mes visuels ? Comment les transférer ?", "La bibliothèque de travail reste dans le stockage du navigateur sur cet appareil. Un autre profil, navigateur ou une application Safari du Dock peut avoir sa propre bibliothèque. Dans Réglages, une sauvegarde conserve les originaux, cadrages, tailles, planches, quantités et langue. À l’import, les visuels correspondants sont mis à jour, les autres sont conservés et les réglages des planches sont remplacés après confirmation."],
      ["folder", "Comment utiliser un dossier de visuels ?", "Dans Chrome ou Edge sur ordinateur, choisissez un Dossier des visuels dans Réglages. L’application y copie les originaux. Activez l’import automatique pour ajouter à la bibliothèque les fichiers déposés dans le dossier pendant que l’application est ouverte. Les fichiers sont conservés des deux côtés. Les cadrages et les planches restent dans la bibliothèque et ses sauvegardes. Vous pouvez aussi importer un dossier en une fois."],
      ["snapshots", "Comment activer les sauvegardes automatiques ?", "Dans les Réglages, choisissez un dossier de sauvegarde et activez Sauvegarder automatiquement. Quand l’application est ouverte et que le dossier est accessible, elle peut y écrire des archives datées après vos modifications. Vérifiez la dernière sauvegarde dans Réglages. Pour récupérer une version, importez le fichier .badgeproof correspondant."],
      ["links", "Pourquoi l’import depuis un lien échoue-t-il ?", "Le lien doit mener directement à un PNG, JPEG, WebP ou PDF. Certains sites interdisent la lecture depuis une autre page. Ouvrez alors le lien, téléchargez le fichier et ajoutez-le depuis votre appareil. Le site ne fait pas transiter vos fichiers par un proxy public."],
      ["install", "Comment installer l’application, l’utiliser hors ligne et la mettre à jour ?", "Dans Chrome ou Edge, choisissez Installer dans le menu du navigateur ou dans Réglages lorsque le bouton apparaît. Dans Safari sur Mac (Sonoma 14 ou plus récent), choisissez Fichier → Ajouter au Dock. Installez avant d’importer vos visuels. Un premier chargement complet permet l’utilisation hors ligne. Réglages affiche l’état de l’application et permet de vérifier les mises à jour. Vous pouvez choisir Plus tard avant de recharger."],
    ],
  },
  en: {
    start: "Guided walkthrough", close: "Close walkthrough", back: "Back", next: "Next", done: "Finish",
    progress: "Step {step} of {total}", show: "Go to highlighted control", reference: "Guidance and FAQs",
    intro: "Open the topic you need. The guided walkthrough is available separately in the header.",
    steps: [
      ["Choose your badge size", "Choose the finished badge size: 25, 32 or 58 mm. For the current size, the cut circle measures {cut} mm and the inner safe circle {safe} mm. The A4 layout adapts to your choice."],
      ["Add your designs", "Drop PNG, JPEG, WebP or PDF files into the library, or click Add designs. Expand the gallery to browse more thumbnails or search for a design."],
      ["Arrange your copies", "Click a circle, then a design, or drag a thumbnail into the circle. For a batch, enter the quantities and add them to the sheet or choose to replace it. The counts you used reset to zero."],
      ["Crop and fill the background", "Select a filled circle, then Crop and check. Keep lettering and essential details inside the inner circle. If the artwork leaves a gap, turn on Fill background to cut edge and choose a colour. Save framing also remembers the fill for this size."],
      ["Print at the correct size", "Save the PDF or choose Print. In the print dialog: A4 portrait, margins None, Custom scale 100%, one page per sheet, headers off. Measure the 50 mm bar before cutting."],
      ["Keep your library safe", "Open Settings to back up originals, framing and sheets. You can also import a backup, check storage and look for an app update there."],
    ],
    faqs: [
      ["start", "How do I get started?", "Choose a size, add a file, then drag its thumbnail onto a circle. You can also select the circle and click the thumbnail. Guided walkthrough in the header explains each step."],
      ["zones", "What belongs inside each circle?", "The outer circle is the cut line; the background should cover it. The face circle shows the finished badge. Keep text, faces and essential details inside the inner safe circle: 19 mm for a 25 mm badge, 26 mm for 32 mm, 50 mm for 58 mm. Inspect this visually: the app cannot identify lettering or important detail."],
      ["copies", "How do I make several copies or pages?", "Set quantities beneath thumbnails. Add them to the sheet to fill vacant circles, or replace the sheet for the current badge size. Extra pages are created as needed and the counts you used reset to zero. Use the page arrows to change pages."],
      ["slots", "How do I copy or clear a circle?", "Copy, Paste and Clear this circle are above the sheet. A copy keeps the design, framing and background. The + beside a filled circle duplicates it into the next vacant one. Clear sheet, beside Undo and Redo, clears every page for the current badge size. Use Undo to recover the sheet."],
      ["framing", "Why save framing and apply to copies separately?", "Save framing stores zoom, position and background fill for this badge size. New copies reuse them. Apply to copies also updates copies already placed. Without saving, the adjustment affects only the copy you edited."],
      ["background", "How do I fill the gap around my artwork?", "In the circle controls or Crop and check, turn on Fill background to cut edge. Choose a colour or sample one from the artwork. The fill covers exposed areas all the way to the cut circle in the sheet, PDF and print."],
      ["quality", "Will my design print sharply?", "The target is 300 effective PPI at the printed size, including crop zoom. A larger source or less magnification can help. If you reduce the artwork, you can fill the gap with a background colour. Inspect contrast and small lettering too."],
      ["printing", "Which print settings should I use?", "A4 portrait (210 × 297 mm), margins None, Custom scale 100% rather than Default, one page per sheet, headers and footers off. Letter is shorter than A4 and can shrink badges or push the bar onto another page. Measure the 50 mm bar. The app cannot enforce printer settings. The clean PDF omits internal guides; the proof retains them for checking."],
      ["library", "Where are my designs? How do I move them?", "Your working library stays in the browser storage on this device. Another profile, browser or Safari Dock app can have its own library. Back up the library in Settings to keep originals, framing, size tags, sheets, quantities and language. On import, matching designs are updated, other designs are kept and sheet settings are replaced after confirmation."],
      ["folder", "How do I use a design folder?", "In desktop Chrome or Edge, choose a Design folder in Settings. The app copies originals there. Turn on automatic import to add files dropped into the folder while the app is open. Files are kept on both sides. Framing and sheets stay in the library and its backups. You can also import a folder once."],
      ["snapshots", "How do I turn on automatic backups?", "In Settings, choose a backup folder and turn on Back up automatically. With the app open and the folder accessible, it can write dated archives after your changes. Check the latest backup in Settings. To recover a version, import its .badgeproof file."],
      ["links", "Why does importing a URL fail?", "Use a direct PNG, JPEG, WebP or PDF link. Some sites block access from another page. Open the link, download the file, then add it from your device. The site does not route your files through a public proxy."],
      ["install", "How do I install it, work offline and update?", "In Chrome or Edge, choose Install in the browser menu or in Settings when the button is available. In Safari on Mac (Sonoma 14 or newer), choose File → Add to Dock. Install before importing designs. A complete first load prepares offline use. Settings shows the app status and lets you check for updates. You can choose Later before reloading."],
    ],
  },
};

const targets = [
  ".format-control", "#drop-zone", ".batch-controls", "#edit-design, .inspector-heading", ".export-actions", "#settings, #help",
];

export function startGuidance({getLanguage, getPreset}) {
  const $ = selector => document.querySelector(selector);
  const dialog = $("#walkthrough");
  const root = document.documentElement;
  let step = 0;
  let rendered = "";
  let highlighted;
  let addedTabindex = false;
  const text = () => content[getLanguage()];
  function clearTarget() {
    highlighted?.classList.remove("tour-target");
    if (addedTabindex) highlighted?.removeAttribute("tabindex");
    highlighted = null;
    addedTabindex = false;
  }
  function positionTarget() {
    if (!highlighted) return;
    const header = $(".app-header");
    const bounds = highlighted.getBoundingClientRect();
    const panelWidth = dialog.offsetWidth;
    const roomOnLeft = bounds.left > panelWidth + 32;
    const roomOnRight = innerWidth - bounds.right > panelWidth + 32;
    dialog.classList.toggle("tour-left", roomOnLeft && !roomOnRight);
    const panel = dialog.getBoundingClientRect();
    const overlapsHorizontally = bounds.left < panel.right && bounds.right > panel.left;
    const coveredBottom = overlapsHorizontally ? Math.ceil(innerHeight - panel.top) + 10 : 0;
    root.style.setProperty("--tour-clearance", coveredBottom + "px");
    const headerBottom = getComputedStyle(header).position === "sticky" ? header.getBoundingClientRect().bottom : 0;
    const libraryBounds = highlighted.closest(".library-body")?.getBoundingClientRect();
    const visibleTop = Math.max(headerBottom, libraryBounds?.top ?? 0);
    const visibleBottom = Math.min(innerHeight - coveredBottom, libraryBounds?.bottom ?? innerHeight);
    if (!header.contains(highlighted) && (bounds.top < visibleTop || bounds.bottom > visibleBottom)) {
      highlighted.scrollIntoView({block: "center", inline: "nearest", behavior: "instant"});
    }
  }
  function highlightStep() {
    clearTarget();
    if (step === 1 || step === 2) $("#library-disclosure").open = true;
    highlighted = targets[step].split(",").map(selector => $(selector.trim()))
      .find(node => node?.getClientRects().length);
    if (!highlighted) return;
    highlighted.classList.add("tour-target");
    addedTabindex = !highlighted.hasAttribute("tabindex") && highlighted.tabIndex < 0;
    if (addedTabindex) highlighted.tabIndex = -1;
    positionTarget();
  }
  function render() {
    const words = text();
    const key = getLanguage() + ":" + getPreset().face;
    if (rendered !== key) {
      const openTopics = new Set([...$("#faq-topics").querySelectorAll("details[open]")].map(node => node.dataset.topic));
      $("#faq-topics").replaceChildren(...words.faqs.map(([id, question, answer]) => {
        const topic = document.createElement("details");
        topic.dataset.topic = id;
        const summary = document.createElement("summary"); summary.textContent = question;
        const body = document.createElement("p"); body.textContent = answer;
        topic.append(summary, body); topic.open = openTopics.has(id);
        return topic;
      }));
      rendered = key;
    }
    $("#start-walkthrough .command-label").textContent = words.start;
    $("#faq-heading").textContent = words.reference;
    $("#faq-intro").textContent = words.intro;
    $("#tour-progress").textContent = words.progress.replace("{step}", step + 1).replace("{total}", words.steps.length);
    $("#tour-meter").value = step + 1;
    $(".tour-copy").scrollTop = 0;
    $("#tour-title").textContent = words.steps[step][0];
    $("#tour-body").textContent = words.steps[step][1].replace("{cut}", getPreset().cut).replace("{safe}", getPreset().safe);
    $("#tour-close .command-label").textContent = words.close;
    $("#tour-back .command-label").textContent = words.back;
    $("#tour-back").disabled = step === 0;
    $("#tour-next .command-label").textContent = step === words.steps.length - 1 ? words.done : words.next;
    $("#tour-show .command-label").textContent = words.show;
  }
  function changeStep(next) {
    step = next;
    render();
    highlightStep();
  }
  function closeTour() {
    clearTarget();
    root.style.removeProperty("--tour-clearance");
    dialog.close();
    // Restore immediately. A queued close-event handler could steal focus
    // from a control the user has already chosen after dismissing the tour.
    $("#start-walkthrough").focus();
  }
  $("#start-walkthrough").onclick = () => {
    if (!dialog.open) dialog.show();
    changeStep(0);
    $("#tour-next").focus({preventScroll: true});
  };
  $("#tour-back").onclick = () => changeStep(Math.max(0, step - 1));
  $("#tour-next").onclick = () => {
    if (step === text().steps.length - 1) closeTour(); else changeStep(step + 1);
  };
  $("#tour-close").onclick = closeTour;
  $("#tour-show").onclick = () => {
    highlightStep();
    highlighted?.focus({preventScroll: true});
  };
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      clearTarget();
      root.style.removeProperty("--tour-clearance");
    }
  });
  window.addEventListener("resize", () => {if (dialog.open) positionTarget();});
  // Nonmodal dialogs allow working with the sheet and need explicit Escape handling.
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && dialog.open && !document.querySelector("dialog:modal")) {
      event.preventDefault(); closeTour();
    }
  });
  for (const selector of ["#help", "#settings", "#expand-gallery"]) {
    $(selector)?.addEventListener("click", () => {if (dialog.open) closeTour();}, {capture: true});
  }
  return {render};
}
