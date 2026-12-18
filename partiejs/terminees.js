/* =====================================================
   terminees.js — logique de la page "Terminées" (terminees.html)
   - Affiche uniquement les tâches dont le statut est "Terminée"
   - Ajout d'une tâche via la fenêtre modale (statut "Terminée" par défaut)
   - Décocher = rouvrir la tâche (elle repasse en "À faire")
   - Suppression
   - Recherche en direct
   - Données partagées avec les autres pages (localStorage)
   ===================================================== */

(function () {
    "use strict";

    var CLE_STOCKAGE = "gestionnaire-taches";
    var STATUT_PAGE = "done";

    var LIBELLES_PRIORITE = { h: "Haute", m: "Moyenne", l: "Basse" };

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
    // On réutilise le texte statique "Tâches terminées" : le compteur le remplace
    var texteStatique = titrePage.parentNode.querySelector("p");
    var sousTitre = texteStatique || document.createElement("p");
    sousTitre.className = "text-body-secondary mb-0";
    if (!texteStatique) titrePage.insertAdjacentElement("afterend", sousTitre);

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

    function creer(tag, classes, texte) {
        var el = document.createElement(tag);
        if (classes) el.className = classes;
        if (texte !== undefined) el.textContent = texte;
        return el;
    }

    /* ---------- Tri : terminées le plus récemment en premier ---------- */
    function dateFin(t) {
        return t.termineeLe || t.creeLe || "";
    }

    function comparer(a, b) {
        var da = dateFin(a);
        var db = dateFin(b);
        if (da !== db) return da < db ? 1 : -1;
        return 0;
    }

    /* ---------- Construction d'une ligne ---------- */
    function creerLigne(tache) {
        var li = creer("li", "list-group-item tache fait d-flex align-items-center gap-3");

        var caseACocher = creer("input", "form-check-input mt-0");
        caseACocher.type = "checkbox";
        caseACocher.id = tache.id;
        caseACocher.checked = true;
        caseACocher.setAttribute("aria-label", "Rouvrir la tâche");
        caseACocher.addEventListener("change", function () {
            if (!caseACocher.checked) rouvrirTache(tache.id);
        });

        var label = creer("label", "flex-grow-1 py-2");
        label.htmlFor = tache.id;
        label.appendChild(creer("span", "titre fw-semibold d-block", tache.titre));

        var details = ["Terminée"];
        if (tache.duree) details.push(formaterDuree(tache.duree));
        label.appendChild(creer("small", "prio-ok fw-semibold", "● " + details.join(" · ")));

        var date = creer("span", "small text-nowrap text-body-secondary");
        if (tache.termineeLe) {
            date.textContent = "Terminée le " +
                new Date(tache.termineeLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
        } else {
            date.textContent = "Terminée";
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
        li.appendChild(date);
        li.appendChild(supprimer);
        return li;
    }

    /* ---------- Affichage ---------- */
    function afficher() {
        var terme = recherche.trim().toLowerCase();
        var terminees = taches.filter(function (t) { return t.statut === STATUT_PAGE; });
        var visibles = terminees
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
                ? "Aucune tâche terminée ne correspond à « " + recherche.trim() + " »."
                : "Aucune tâche terminée pour le moment.";
            vide.classList.remove("d-none");
        } else {
            vide.classList.add("d-none");
        }

        // Sous-titre : compteur
        sousTitre.textContent = terminees.length
            ? terminees.length + " tâche" + (terminees.length > 1 ? "s" : "") +
              " terminée" + (terminees.length > 1 ? "s" : "")
            : "Tâches terminées";
    }

    /* ---------- Actions ---------- */
    function ajouterTache(donnees) {
        var tache = {
            id: nouvelId(),
            titre: donnees.titre,
            priorite: donnees.priorite,
            echeance: donnees.echeance,
            duree: donnees.duree,
            statut: donnees.statut,
            creeLe: new Date().toISOString()
        };
        if (tache.statut === "done") tache.termineeLe = tache.creeLe;
        taches.push(tache);
        sauvegarder();
        afficher();
    }

    function rouvrirTache(id) {
        taches.forEach(function (t) {
            if (t.id === id) {
                t.statut = "todo";
                delete t.termineeLe;
            }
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

    // Sur cette page, le statut proposé par défaut est "Terminée"
    modalEl.addEventListener("show.bs.modal", function () {
        formulaire.statut.value = STATUT_PAGE;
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
