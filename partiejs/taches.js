/* =====================================================
   taches.js — logique de la page "Mes tâches" (taches.html)
   - Ajout d'une tâche via la fenêtre modale
   - Affichage de la liste (même style que le tableau de bord)
   - Cocher / décocher = terminer / rouvrir une tâche
   - Suppression
   - Recherche en direct
   - Sauvegarde dans le localStorage (les tâches restent après rechargement)
   ===================================================== */

(function () {
    "use strict";

    var CLE_STOCKAGE = "gestionnaire-taches";

    var LIBELLES_PRIORITE = { h: "Haute", m: "Moyenne", l: "Basse" };
    var LIBELLES_STATUT = { todo: "À faire", doing: "En cours", done: "Terminée" };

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

    /* ---------- Zone d'affichage (créée par le script) ---------- */
    var sousTitre = document.createElement("p");
    sousTitre.className = "text-body-secondary mb-0";
    titrePage.insertAdjacentElement("afterend", sousTitre);

    var panneau = document.createElement("section");
    panneau.className = "card panel";
    var corps = document.createElement("div");
    corps.className = "card-body";
    var liste = document.createElement("ul");
    liste.className = "list-group list-group-flush";
    var vide = document.createElement("p");
    vide.className = "text-body-secondary text-center my-4 d-none";
    corps.appendChild(liste);
    corps.appendChild(vide);
    panneau.appendChild(corps);
    main.appendChild(panneau);

    /* ---------- Utilitaires ---------- */
    function aujourdhui() {
        var d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }

    // "2026-11-27" -> objet Date à minuit (heure locale)
    function lireDate(texte) {
        if (!texte) return null;
        var p = texte.split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    function formaterEcheance(texte) {
        var d = lireDate(texte);
        if (!d) return "";
        var ecart = Math.round((d - aujourdhui()) / 86400000);
        if (ecart === 0) return "Aujourd’hui";
        if (ecart === 1) return "Demain";
        return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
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

    /* ---------- Tri : non terminées d'abord, puis échéance, puis priorité ---------- */
    var ORDRE_PRIORITE = { h: 0, m: 1, l: 2 };

    function comparer(a, b) {
        var faitA = a.statut === "done" ? 1 : 0;
        var faitB = b.statut === "done" ? 1 : 0;
        if (faitA !== faitB) return faitA - faitB;

        var da = a.echeance || "9999-12-31";
        var db = b.echeance || "9999-12-31";
        if (da !== db) return da < db ? -1 : 1;

        return ORDRE_PRIORITE[a.priorite] - ORDRE_PRIORITE[b.priorite];
    }

    /* ---------- Construction d'une ligne ---------- */
    function creerLigne(tache) {
        var fait = tache.statut === "done";

        var li = creer("li", "list-group-item tache d-flex align-items-center gap-3");
        if (tache.priorite === "h" && !fait) li.classList.add("tache-h");
        if (fait) li.classList.add("fait");

        var caseACocher = creer("input", "form-check-input mt-0");
        caseACocher.type = "checkbox";
        caseACocher.id = tache.id;
        caseACocher.checked = fait;
        caseACocher.setAttribute("aria-label", "Terminer la tâche");
        caseACocher.addEventListener("change", function () {
            changerStatut(tache.id, caseACocher.checked ? "done" : "todo");
        });

        var label = creer("label", "flex-grow-1 py-2");
        label.htmlFor = tache.id;
        label.appendChild(creer("span", "titre fw-semibold d-block", tache.titre));

        var classePrio = fait ? "prio-ok" : "prio-" + tache.priorite;
        var details = [];
        if (tache.statut === "doing") details.push("En cours");
        if (fait) details.push("Terminée");
        if (!fait) details.push(LIBELLES_PRIORITE[tache.priorite]);
        if (tache.duree) details.push(formaterDuree(tache.duree));
        label.appendChild(creer("small", classePrio + " fw-semibold", "● " + details.join(" · ")));

        var echeance = creer("span", "small text-nowrap");
        if (fait) {
            echeance.className += " text-body-secondary";
            echeance.textContent = "Terminée";
        } else if (enRetard(tache)) {
            echeance.className += " text-danger fw-semibold";
            echeance.textContent = "En retard · " + formaterEcheance(tache.echeance);
        } else {
            echeance.className += " text-body-secondary";
            echeance.textContent = formaterEcheance(tache.echeance);
        }

        var supprimer = creer("button", "btn btn-sm btn-outline-danger");
        supprimer.type = "button";
        supprimer.setAttribute("aria-label", "Supprimer la tâche « " + tache.titre + " »");
        supprimer.appendChild(creer("i", "bi bi-trash"));
        supprimer.addEventListener("click", function () {
            supprimerTache(tache.id);
        });

        li.appendChild(caseACocher);
        li.appendChild(label);
        li.appendChild(echeance);
        li.appendChild(supprimer);
        return li;
    }

    /* ---------- Affichage ---------- */
    function afficher() {
        var terme = recherche.trim().toLowerCase();
        var visibles = taches
            .filter(function (t) {
                return t.titre.toLowerCase().indexOf(terme) !== -1;
            })
            .sort(comparer);

        liste.innerHTML = "";
        visibles.forEach(function (t) {
            liste.appendChild(creerLigne(t));
        });

        // Message quand il n'y a rien à montrer
        if (visibles.length === 0) {
            vide.textContent = terme
                ? "Aucune tâche ne correspond à « " + recherche.trim() + " »."
                : "Aucune tâche pour le moment. Cliquez sur « Ajouter une tâche » pour commencer.";
            vide.classList.remove("d-none");
        } else {
            vide.classList.add("d-none");
        }

        // Sous-titre : compteur
        var terminees = taches.filter(function (t) { return t.statut === "done"; }).length;
        sousTitre.textContent = taches.length
            ? terminees + " terminée" + (terminees > 1 ? "s" : "") + " sur " + taches.length +
              " tâche" + (taches.length > 1 ? "s" : "")
            : "";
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

    // Remet le formulaire à zéro et met le curseur dans "Titre" à l'ouverture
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
