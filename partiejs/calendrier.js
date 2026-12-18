/* =====================================================
   calendrier.js — logique de la page "Calendrier" (calendrier.html)
   - Grille mensuelle (semaine du lundi au dimanche)
   - Navigation : mois précédent / suivant / aujourd'hui
   - Les tâches apparaissent à leur date d'échéance
   - Clic sur un jour = liste des tâches de ce jour
   - Ajout d'une tâche via la fenêtre modale (date pré-remplie)
   - Cocher / décocher, suppression, recherche en direct
   - Même sauvegarde (localStorage) que la page "Mes tâches"
   ===================================================== */

(function () {
    "use strict";

    var CLE_STOCKAGE = "gestionnaire-taches";

    var LIBELLES_PRIORITE = { h: "Haute", m: "Moyenne", l: "Basse" };
    var JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
    var MAX_PASTILLES = 6; // nombre de tâches affichées dans une case

    /* ---------- Éléments de la page ---------- */
    var main = document.querySelector("main");
    var formulaire = document.querySelector("#modalTache form");
    var modalEl = document.getElementById("modalTache");
    var champRecherche = document.querySelector('input[type="search"]');
    var formRecherche = document.querySelector('form[role="search"]');
    var titrePage = main.querySelector("h1");

    /* ---------- Données ---------- */
    var taches = charger();
    var recherche = "";

    function charger() {
        try {
            var brut = localStorage.getItem(CLE_STOCKAGE);
            return brut ? JSON.parse(brut) : [];
        } catch (e) {
            return [];
        }
    }

    function sauvegarder() {
        try {
            localStorage.setItem(CLE_STOCKAGE, JSON.stringify(taches));
        } catch (e) {
            /* stockage indisponible : on continue sans sauvegarde */
        }
    }

    function nouvelId() {
        return "t" + Date.now() + Math.floor(Math.random() * 1000);
    }

    /* ---------- Utilitaires de dates ---------- */
    function aujourdhui() {
        var d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }

    // Date -> "2026-11-27" (heure locale)
    function versTexte(d) {
        var m = d.getMonth() + 1;
        var j = d.getDate();
        return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (j < 10 ? "0" : "") + j;
    }

    // "2026-11-27" -> objet Date à minuit (heure locale)
    function lireDate(texte) {
        if (!texte) return null;
        var p = texte.split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    function majuscule(texte) {
        return texte.charAt(0).toUpperCase() + texte.slice(1);
    }

    function formaterDuree(minutes) {
        if (!minutes) return "";
        var h = Math.floor(minutes / 60);
        var m = minutes % 60;
        if (h && m) return h + "h " + m + "m";
        if (h) return h + "h";
        return m + " min";
    }

    function enRetard(tache) {
        var d = lireDate(tache.echeance);
        return tache.statut !== "done" && d !== null && d < aujourdhui();
    }

    function creer(tag, classes, texte) {
        var el = document.createElement(tag);
        if (classes) el.className = classes;
        if (texte !== undefined) el.textContent = texte;
        return el;
    }

    /* ---------- État de l'affichage ---------- */
    var moisAffiche = new Date(aujourdhui().getFullYear(), aujourdhui().getMonth(), 1);
    var jourSelectionne = versTexte(aujourdhui());

    /* ---------- Styles propres au calendrier (ajoutés par le script) ---------- */
    var style = document.createElement("style");
    style.textContent =
        ".cal-grille{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:#DDE3EE;border:1px solid #DDE3EE;border-radius:.5rem;overflow:hidden}" +
        ".cal-entete{background:#F1F4F9;text-align:center;font-size:.8rem;font-weight:700;color:#5A6682;padding:.5rem 0}" +
        ".cal-jour{background:#fff;border:0;text-align:left;min-height:104px;padding:.35rem;display:flex;flex-direction:column;gap:2px;cursor:pointer;min-width:0}" +
        ".cal-jour:hover{background:#F5F8FE}" +
        ".cal-jour:focus-visible{outline:2px solid #1D4ED8;outline-offset:-2px}" +
        ".cal-jour.autre-mois{background:#F9FAFC}" +
        ".cal-jour.autre-mois .cal-num{color:#A3ACBF}" +
        ".cal-jour.selection{background:#E8EFFD;box-shadow:inset 0 0 0 2px #1D4ED8}" +
        ".cal-num{font-size:.85rem;font-weight:600;width:1.7rem;height:1.7rem;display:grid;place-items:center;border-radius:50%}" +
        ".cal-jour.aujourdhui .cal-num{background:#1D4ED8;color:#fff}" +
        ".cal-pastille{display:block;font-size:.72rem;line-height:1.3;padding:1px 6px;border-radius:4px;border-left:3px solid;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
        ".cal-pastille.p-h{background:#FDECEC;border-color:#C62828;color:#8E1B1B}" +
        ".cal-pastille.p-m{background:#FDF0E7;border-color:#C2410C;color:#8A2E08}" +
        ".cal-pastille.p-l{background:#E8EFFD;border-color:#1D4ED8;color:#173A9E}" +
        ".cal-pastille.p-ok{background:#E8F5EC;border-color:#15803D;color:#0F5D2B;text-decoration:line-through}" +
        ".cal-plus{font-size:.72rem;color:#5A6682;padding-left:6px}" +
        "@media (max-width:767.98px){.cal-jour{min-height:62px;padding:.2rem}.cal-pastille{font-size:0;height:6px;padding:0;border-left-width:0;border-radius:3px}.cal-plus{font-size:.65rem;padding-left:2px}}";
    document.head.appendChild(style);

    /* ---------- Zone d'affichage (créée par le script) ---------- */
    var sousTitre = creer("p", "text-body-secondary mb-0");
    titrePage.parentNode.appendChild(sousTitre);

    // Carte du calendrier
    var panneauCal = creer("section", "card panel mb-4");
    var corpsCal = creer("div", "card-body");

    var barre = creer("div", "d-flex flex-wrap align-items-center gap-2 mb-3");
    var boutonPrec = creer("button", "btn btn-outline-secondary");
    boutonPrec.type = "button";
    boutonPrec.setAttribute("aria-label", "Mois précédent");
    boutonPrec.appendChild(creer("i", "bi bi-chevron-left"));
    var boutonSuiv = creer("button", "btn btn-outline-secondary");
    boutonSuiv.type = "button";
    boutonSuiv.setAttribute("aria-label", "Mois suivant");
    boutonSuiv.appendChild(creer("i", "bi bi-chevron-right"));
    var titreMois = creer("h2", "h4 fw-bold mb-0 mx-2 flex-grow-1");
    titreMois.setAttribute("aria-live", "polite");
    var boutonAujourdhui = creer("button", "btn btn-outline-primary", "Aujourd’hui");
    boutonAujourdhui.type = "button";
    barre.appendChild(boutonPrec);
    barre.appendChild(boutonSuiv);
    barre.appendChild(titreMois);
    barre.appendChild(boutonAujourdhui);

    var grille = creer("div", "cal-grille");
    grille.setAttribute("role", "grid");

    corpsCal.appendChild(barre);
    corpsCal.appendChild(grille);
    panneauCal.appendChild(corpsCal);
    main.appendChild(panneauCal);

    // Carte du détail d'une journée
    var panneauJour = creer("section", "card panel");
    var corpsJour = creer("div", "card-body");
    var enteteJour = creer("div", "d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2");
    var titreJour = creer("h2", "h5 fw-bold mb-0");
    var boutonAjouterJour = creer("button", "btn btn-sm btn-outline-primary", "Ajouter une tâche ce jour");
    boutonAjouterJour.type = "button";
    enteteJour.appendChild(titreJour);
    enteteJour.appendChild(boutonAjouterJour);
    var listeJour = creer("ul", "list-group list-group-flush");
    var videJour = creer("p", "text-body-secondary text-center my-4 d-none");
    corpsJour.appendChild(enteteJour);
    corpsJour.appendChild(listeJour);
    corpsJour.appendChild(videJour);
    panneauJour.appendChild(corpsJour);
    main.appendChild(panneauJour);

    /* ---------- Tâches filtrées par la recherche, rangées par jour ---------- */
    function tachesParJour() {
        var terme = recherche.trim().toLowerCase();
        var index = {};
        taches.forEach(function (t) {
            if (!t.echeance) return;
            if (t.titre.toLowerCase().indexOf(terme) === -1) return;
            if (!index[t.echeance]) index[t.echeance] = [];
            index[t.echeance].push(t);
        });
        return index;
    }

    // Non terminées d'abord, puis priorité haute -> basse
    var ORDRE_PRIORITE = { h: 0, m: 1, l: 2 };
    function comparer(a, b) {
        var faitA = a.statut === "done" ? 1 : 0;
        var faitB = b.statut === "done" ? 1 : 0;
        if (faitA !== faitB) return faitA - faitB;
        return ORDRE_PRIORITE[a.priorite] - ORDRE_PRIORITE[b.priorite];
    }

    /* ---------- Grille du mois ---------- */
    function afficherGrille() {
        var annee = moisAffiche.getFullYear();
        var mois = moisAffiche.getMonth();
        var nbJours = new Date(annee, mois + 1, 0).getDate();
        var decalage = (new Date(annee, mois, 1).getDay() + 6) % 7; // lundi = 0
        var nbCases = Math.ceil((decalage + nbJours) / 7) * 7;
        var index = tachesParJour();
        var aujourdhuiTexte = versTexte(aujourdhui());

        titreMois.textContent = majuscule(
            moisAffiche.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
        );

        grille.innerHTML = "";

        JOURS.forEach(function (nom) {
            var cellule = creer("div", "cal-entete", nom);
            cellule.setAttribute("role", "columnheader");
            grille.appendChild(cellule);
        });

        for (var i = 0; i < nbCases; i++) {
            var date = new Date(annee, mois, 1 - decalage + i);
            var texte = versTexte(date);
            var duJour = (index[texte] || []).slice().sort(comparer);

            var classes = "cal-jour";
            if (date.getMonth() !== mois) classes += " autre-mois";
            if (texte === aujourdhuiTexte) classes += " aujourdhui";
            if (texte === jourSelectionne) classes += " selection";

            var bouton = creer("button", classes);
            bouton.type = "button";
            bouton.setAttribute("role", "gridcell");
            bouton.dataset.date = texte;
            bouton.setAttribute(
                "aria-label",
                date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) +
                    ", " + duJour.length + " tâche" + (duJour.length > 1 ? "s" : "")
            );

            bouton.appendChild(creer("span", "cal-num", String(date.getDate())));

            duJour.slice(0, MAX_PASTILLES).forEach(function (t) {
                var fait = t.statut === "done";
                var p = creer("span", "cal-pastille " + (fait ? "p-ok" : "p-" + t.priorite), t.titre);
                p.title = t.titre;
                bouton.appendChild(p);
            });
            if (duJour.length > MAX_PASTILLES) {
                bouton.appendChild(creer("span", "cal-plus", "+ " + (duJour.length - MAX_PASTILLES) + " autre" +
                    (duJour.length - MAX_PASTILLES > 1 ? "s" : "")));
            }

            grille.appendChild(bouton);
        }
    }

    /* ---------- Détail du jour sélectionné ---------- */
    function creerLigne(tache) {
        var fait = tache.statut === "done";

        var li = creer("li", "list-group-item tache d-flex align-items-center gap-3");
        if (tache.priorite === "h" && !fait) li.classList.add("tache-h");
        if (fait) li.classList.add("fait");

        var caseACocher = creer("input", "form-check-input mt-0");
        caseACocher.type = "checkbox";
        caseACocher.id = "cal-" + tache.id;
        caseACocher.checked = fait;
        caseACocher.setAttribute("aria-label", "Terminer la tâche");
        caseACocher.addEventListener("change", function () {
            changerStatut(tache.id, caseACocher.checked ? "done" : "todo");
        });

        var label = creer("label", "flex-grow-1 py-2");
        label.htmlFor = caseACocher.id;
        label.appendChild(creer("span", "titre fw-semibold d-block", tache.titre));

        var classePrio = fait ? "prio-ok" : "prio-" + tache.priorite;
        var details = [];
        if (tache.statut === "doing") details.push("En cours");
        if (fait) details.push("Terminée");
        if (!fait) details.push(LIBELLES_PRIORITE[tache.priorite]);
        if (tache.duree) details.push(formaterDuree(tache.duree));
        label.appendChild(creer("small", classePrio + " fw-semibold", "● " + details.join(" · ")));

        li.appendChild(caseACocher);
        li.appendChild(label);

        if (enRetard(tache)) {
            li.appendChild(creer("span", "small text-danger fw-semibold text-nowrap", "En retard"));
        }

        var supprimer = creer("button", "btn btn-sm btn-outline-danger");
        supprimer.type = "button";
        supprimer.setAttribute("aria-label", "Supprimer la tâche « " + tache.titre + " »");
        supprimer.appendChild(creer("i", "bi bi-trash"));
        supprimer.addEventListener("click", function () {
            supprimerTache(tache.id);
        });
        li.appendChild(supprimer);

        return li;
    }

    function afficherJour() {
        var date = lireDate(jourSelectionne);
        titreJour.textContent = majuscule(
            date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        );

        var duJour = (tachesParJour()[jourSelectionne] || []).slice().sort(comparer);

        listeJour.innerHTML = "";
        duJour.forEach(function (t) {
            listeJour.appendChild(creerLigne(t));
        });

        if (duJour.length === 0) {
            videJour.textContent = recherche.trim()
                ? "Aucune tâche ne correspond à « " + recherche.trim() + " » ce jour-là."
                : "Aucune tâche prévue ce jour-là.";
            videJour.classList.remove("d-none");
        } else {
            videJour.classList.add("d-none");
        }
    }

    function afficherSousTitre() {
        var sansDate = taches.filter(function (t) { return !t.echeance; }).length;
        sousTitre.textContent = sansDate
            ? sansDate + " tâche" + (sansDate > 1 ? "s" : "") +
              " sans échéance (visible" + (sansDate > 1 ? "s" : "") + " dans « Mes tâches »)."
            : "";
    }

    function afficher() {
        afficherGrille();
        afficherJour();
        afficherSousTitre();
    }

    /* ---------- Actions ---------- */
    function ajouterTache(donnees) {
        taches.push({
            id: nouvelId(),
            titre: donnees.titre,
            priorite: donnees.priorite,
            echeance: donnees.echeance,
            duree: donnees.duree,
            statut: donnees.statut,
            creeLe: new Date().toISOString()
        });
        sauvegarder();

        // Si la tâche a une date, on se place sur ce jour pour la voir tout de suite
        if (donnees.echeance) {
            jourSelectionne = donnees.echeance;
            var d = lireDate(donnees.echeance);
            moisAffiche = new Date(d.getFullYear(), d.getMonth(), 1);
        }
        afficher();
    }

    function changerStatut(id, statut) {
        taches.forEach(function (t) {
            if (t.id === id) t.statut = statut;
        });
        sauvegarder();
        afficher();
    }

    function supprimerTache(id) {
        var tache = taches.find(function (t) { return t.id === id; });
        if (!tache) return;
        if (!window.confirm("Supprimer la tâche « " + tache.titre + " » ?")) return;
        taches = taches.filter(function (t) { return t.id !== id; });
        sauvegarder();
        afficher();
    }

    function changerMois(decalage) {
        moisAffiche = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() + decalage, 1);
        afficher();
    }

    function allerAujourdhui() {
        var d = aujourdhui();
        moisAffiche = new Date(d.getFullYear(), d.getMonth(), 1);
        jourSelectionne = versTexte(d);
        afficher();
    }

    /* ---------- Navigation ---------- */
    boutonPrec.addEventListener("click", function () { changerMois(-1); });
    boutonSuiv.addEventListener("click", function () { changerMois(1); });
    boutonAujourdhui.addEventListener("click", allerAujourdhui);

    // Un seul écouteur pour toutes les cases (délégation)
    grille.addEventListener("click", function (e) {
        var bouton = e.target.closest(".cal-jour");
        if (!bouton) return;
        jourSelectionne = bouton.dataset.date;
        var d = lireDate(jourSelectionne);
        // Un clic sur un jour grisé (mois voisin) change de mois
        moisAffiche = new Date(d.getFullYear(), d.getMonth(), 1);
        afficher();
        var cible = grille.querySelector('[data-date="' + jourSelectionne + '"]');
        if (cible) cible.focus();
    });

    boutonAjouterJour.addEventListener("click", function () {
        bootstrap.Modal.getOrCreateInstance(modalEl).show();
    });

    /* ---------- Formulaire d'ajout ---------- */
    formulaire.addEventListener("submit", function (e) {
        e.preventDefault();

        var titre = formulaire.titre.value.trim();
        if (!titre) {
            formulaire.titre.focus();
            return;
        }

        var duree = parseInt(formulaire.duree.value, 10);

        ajouterTache({
            titre: titre,
            priorite: formulaire.priorite.value,
            echeance: formulaire.echeance.value,
            duree: isNaN(duree) ? 0 : duree,
            statut: formulaire.statut.value
        });

        formulaire.reset();
        var modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    });

    // À l'ouverture : la date du jour sélectionné est pré-remplie
    modalEl.addEventListener("show.bs.modal", function () {
        if (!formulaire.echeance.value) formulaire.echeance.value = jourSelectionne;
    });
    modalEl.addEventListener("shown.bs.modal", function () {
        formulaire.titre.focus();
    });
    modalEl.addEventListener("hidden.bs.modal", function () {
        formulaire.reset();
    });

    /* ---------- Recherche ---------- */
    champRecherche.addEventListener("input", function () {
        recherche = champRecherche.value;
        afficher();
    });
    formRecherche.addEventListener("submit", function (e) {
        e.preventDefault(); // évite de recharger la page avec Entrée
    });

    /* ---------- Démarrage ---------- */
    afficher();
})();
