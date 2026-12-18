/* =====================================================
   projets.js — logique de la page "Mes projets" (projets.html)
   - Création d'un projet (nom, description, couleur) via une fenêtre modale
   - Une carte par projet : progression + liste de ses tâches
   - Ajout d'une tâche directement dans un projet
     (un champ "Projet" est ajouté à la fenêtre "Ajouter une tâche")
   - Cocher / décocher une tâche, suppression d'un projet
   - Recherche en direct
   - Sauvegarde dans le localStorage :
       "gestionnaire-projets" -> la liste des projets
       "gestionnaire-taches"  -> les tâches (même clé que "Mes tâches"),
                                 chaque tâche reçoit un champ "projet" (id du projet)
   ===================================================== */

(function () {
    "use strict";

    var CLE_PROJETS = "gestionnaire-projets";
    var CLE_TACHES = "gestionnaire-taches";

    var COULEURS = [
        { code: "#1D4ED8", nom: "Bleu" },
        { code: "#15803D", nom: "Vert" },
        { code: "#C2410C", nom: "Orange" },
        { code: "#C62828", nom: "Rouge" },
        { code: "#7E22CE", nom: "Violet" },
        { code: "#0E7490", nom: "Turquoise" }
    ];

    var LIBELLES_PRIORITE = { h: "Haute", m: "Moyenne", l: "Basse" };

    /* ---------- Éléments de la page ---------- */
    var main = document.querySelector("main");
    var modalTacheEl = document.getElementById("modalTache");
    var formTache = document.querySelector("#modalTache form");
    var champRecherche = document.querySelector('input[type="search"]');
    var formRecherche = document.querySelector('form[role="search"]');
    var titrePage = main.querySelector("h1");
    var boutonTache = main.querySelector('[data-bs-target="#modalTache"]');

    /* ---------- Données ---------- */
    var projets = lire(CLE_PROJETS);
    var taches = lire(CLE_TACHES);
    var recherche = "";
    var projetPreselectionne = ""; // projet proposé à l'ouverture de la fenêtre d'ajout

    function lire(cle) {
        try {
            var brut = localStorage.getItem(cle);
            return brut ? JSON.parse(brut) : [];
        } catch (e) {
            return [];
        }
    }

    function ecrire(cle, valeur) {
        try {
            localStorage.setItem(cle, JSON.stringify(valeur));
        } catch (e) {
            /* stockage indisponible : on continue sans sauvegarde */
        }
    }

    function nouvelId(prefixe) {
        return prefixe + Date.now() + Math.floor(Math.random() * 1000);
    }

    /* ---------- Utilitaires ---------- */
    function creer(tag, classes, texte) {
        var el = document.createElement(tag);
        if (classes) el.className = classes;
        if (texte !== undefined) el.textContent = texte;
        return el;
    }

    function aujourdhui() {
        var d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }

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

    function enRetard(tache) {
        var d = lireDate(tache.echeance);
        return tache.statut !== "done" && d !== null && d < aujourdhui();
    }

    function pluriel(n, mot) {
        return n + " " + mot + (n > 1 ? "s" : "");
    }

    /* ---------- Styles propres à la page (ajoutés par le script) ---------- */
    var style = document.createElement("style");
    style.textContent =
        ".projet-carte{border-top:4px solid var(--couleur,#1D4ED8)}" +
        ".projet-carte .progress-bar{background-color:var(--couleur,#1D4ED8)}" +
        ".pastille-couleur{width:14px;height:14px;border-radius:50%;background:var(--couleur,#1D4ED8);flex:none}" +
        ".choix-couleur{display:flex;flex-wrap:wrap;gap:.5rem}" +
        ".choix-couleur input{position:absolute;opacity:0;pointer-events:none}" +
        ".choix-couleur label{width:2rem;height:2rem;border-radius:50%;background:var(--couleur);cursor:pointer;border:3px solid #fff;box-shadow:0 0 0 1px #C9D1E0}" +
        ".choix-couleur input:checked + label{box-shadow:0 0 0 3px var(--couleur)}" +
        ".choix-couleur input:focus-visible + label{outline:2px solid #000;outline-offset:2px}";
    document.head.appendChild(style);

    /* ---------- Bouton "Nouveau projet" (à côté de "Ajouter une tâche") ---------- */
    var boutonProjet = creer("button", "btn btn-outline-primary btn-lg fs-6", "Nouveau projet");
    boutonProjet.type = "button";
    boutonProjet.setAttribute("data-bs-toggle", "modal");
    boutonProjet.setAttribute("data-bs-target", "#modalProjet");

    var groupeBoutons = creer("div", "d-flex flex-wrap gap-2");
    boutonTache.parentNode.insertBefore(groupeBoutons, boutonTache);
    groupeBoutons.appendChild(boutonProjet);
    groupeBoutons.appendChild(boutonTache);

    /* ---------- Fenêtre modale "Nouveau projet" (créée par le script) ---------- */
    var modalProjetEl = creer("div", "modal fade");
    modalProjetEl.id = "modalProjet";
    modalProjetEl.tabIndex = -1;
    modalProjetEl.setAttribute("aria-labelledby", "modalProjetTitre");
    modalProjetEl.setAttribute("aria-hidden", "true");
    modalProjetEl.innerHTML =
        '<div class="modal-dialog modal-dialog-centered">' +
        '<form class="modal-content">' +
        '<div class="modal-header">' +
        '<h2 class="modal-title fs-5 fw-bold" id="modalProjetTitre">Nouveau projet</h2>' +
        '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fermer"></button>' +
        "</div>" +
        '<div class="modal-body">' +
        '<div class="mb-3"><label for="nomProjet" class="form-label fw-semibold">Nom</label>' +
        '<input type="text" class="form-control" id="nomProjet" name="nom" required maxlength="60"></div>' +
        '<div class="mb-3"><label for="descProjet" class="form-label fw-semibold">Description</label>' +
        '<textarea class="form-control" id="descProjet" name="description" rows="2" maxlength="200"></textarea></div>' +
        '<fieldset><legend class="form-label fw-semibold fs-6">Couleur</legend>' +
        '<div class="choix-couleur" id="choixCouleur"></div></fieldset>' +
        "</div>" +
        '<div class="modal-footer">' +
        '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Annuler</button>' +
        '<button type="submit" class="btn btn-primary">Créer le projet</button>' +
        "</div>" +
        "</form></div>";
    document.body.appendChild(modalProjetEl);

    var formProjet = modalProjetEl.querySelector("form");
    var zoneCouleurs = modalProjetEl.querySelector("#choixCouleur");

    COULEURS.forEach(function (c, i) {
        var id = "couleur" + i;
        var radio = creer("input");
        radio.type = "radio";
        radio.name = "couleur";
        radio.id = id;
        radio.value = c.code;
        if (i === 0) radio.checked = true;
        var label = creer("label");
        label.htmlFor = id;
        label.title = c.nom;
        label.style.setProperty("--couleur", c.code);
        var texteSr = creer("span", "visually-hidden", c.nom);
        label.appendChild(texteSr);
        zoneCouleurs.appendChild(radio);
        zoneCouleurs.appendChild(label);
    });

    /* ---------- Champ "Projet" dans la fenêtre d'ajout de tâche ---------- */
    var groupeProjet = creer("div", "mb-3");
    var labelProjet = creer("label", "form-label fw-semibold", "Projet");
    labelProjet.htmlFor = "projetTache";
    var selectProjet = creer("select", "form-select");
    selectProjet.id = "projetTache";
    selectProjet.name = "projet";
    groupeProjet.appendChild(labelProjet);
    groupeProjet.appendChild(selectProjet);
    formTache.titre.closest(".mb-3").insertAdjacentElement("afterend", groupeProjet);

    function remplirSelectProjet(idSelectionne) {
        selectProjet.innerHTML = "";
        var aucun = creer("option", "", "Aucun projet");
        aucun.value = "";
        selectProjet.appendChild(aucun);
        projets.forEach(function (p) {
            var o = creer("option", "", p.nom);
            o.value = p.id;
            selectProjet.appendChild(o);
        });
        selectProjet.value = idSelectionne || "";
    }

    /* ---------- Zone d'affichage (créée par le script) ---------- */
    var sousTitre = creer("p", "text-body-secondary mb-0");
    titrePage.insertAdjacentElement("afterend", sousTitre);

    var rangee = creer("div", "row g-3");
    var vide = creer("p", "text-body-secondary text-center my-5 d-none");
    main.appendChild(rangee);
    main.appendChild(vide);

    /* ---------- Calculs sur un projet ---------- */
    function tachesDuProjet(idProjet) {
        return taches.filter(function (t) { return t.projet === idProjet; });
    }

    // Non terminées d'abord, puis par échéance
    function comparer(a, b) {
        var faitA = a.statut === "done" ? 1 : 0;
        var faitB = b.statut === "done" ? 1 : 0;
        if (faitA !== faitB) return faitA - faitB;
        var da = a.echeance || "9999-12-31";
        var db = b.echeance || "9999-12-31";
        if (da !== db) return da < db ? -1 : 1;
        return 0;
    }

    /* ---------- Une ligne de tâche dans une carte ---------- */
    function creerLigneTache(tache) {
        var fait = tache.statut === "done";

        var li = creer("li", "list-group-item tache d-flex align-items-center gap-2 px-0");
        if (tache.priorite === "h" && !fait) li.classList.add("tache-h", "ps-2");
        if (fait) li.classList.add("fait");

        var caseACocher = creer("input", "form-check-input mt-0");
        caseACocher.type = "checkbox";
        caseACocher.id = "proj-" + tache.id;
        caseACocher.checked = fait;
        caseACocher.setAttribute("aria-label", "Terminer la tâche");
        caseACocher.addEventListener("change", function () {
            changerStatut(tache.id, caseACocher.checked ? "done" : "todo");
        });

        var label = creer("label", "flex-grow-1 small");
        label.htmlFor = caseACocher.id;
        label.appendChild(creer("span", "titre fw-semibold d-block", tache.titre));
        if (!fait) {
            label.appendChild(
                creer("span", "prio-" + tache.priorite + " fw-semibold", "● " + LIBELLES_PRIORITE[tache.priorite])
            );
        }

        li.appendChild(caseACocher);
        li.appendChild(label);

        if (tache.echeance && !fait) {
            var echeance = creer("span", "small text-nowrap");
            if (enRetard(tache)) {
                echeance.className += " text-danger fw-semibold";
                echeance.textContent = "En retard · " + formaterEcheance(tache.echeance);
            } else {
                echeance.className += " text-body-secondary";
                echeance.textContent = formaterEcheance(tache.echeance);
            }
            li.appendChild(echeance);
        }

        return li;
    }

    /* ---------- Une carte de projet ---------- */
    function creerCarte(projet) {
        var liees = tachesDuProjet(projet.id).sort(comparer);
        var terminees = liees.filter(function (t) { return t.statut === "done"; }).length;
        var pourcentage = liees.length ? Math.round((terminees / liees.length) * 100) : 0;

        var col = creer("div", "col-md-6 col-xl-4");
        var carte = creer("article", "card panel projet-carte h-100");
        carte.style.setProperty("--couleur", projet.couleur);
        var corps = creer("div", "card-body d-flex flex-column");

        // En-tête : pastille de couleur + nom
        var entete = creer("div", "d-flex align-items-center gap-2 mb-1");
        entete.appendChild(creer("span", "pastille-couleur"));
        entete.appendChild(creer("h2", "h5 fw-bold mb-0 flex-grow-1", projet.nom));
        corps.appendChild(entete);

        if (projet.description) {
            corps.appendChild(creer("p", "text-body-secondary small mb-2", projet.description));
        }

        // Progression
        var ligneProgres = creer("div", "d-flex justify-content-between small fw-semibold mb-1 mt-2");
        ligneProgres.appendChild(
            creer("span", "", liees.length ? terminees + " / " + pluriel(liees.length, "tâche") : "Aucune tâche")
        );
        ligneProgres.appendChild(creer("span", "", pourcentage + " %"));
        corps.appendChild(ligneProgres);

        var barre = creer("div", "progress mb-3");
        barre.setAttribute("role", "progressbar");
        barre.setAttribute("aria-label", "Avancement du projet " + projet.nom);
        barre.setAttribute("aria-valuenow", String(pourcentage));
        barre.setAttribute("aria-valuemin", "0");
        barre.setAttribute("aria-valuemax", "100");
        var remplissage = creer("div", "progress-bar");
        remplissage.style.width = pourcentage + "%";
        barre.appendChild(remplissage);
        corps.appendChild(barre);

        // Liste des tâches du projet
        if (liees.length) {
            var liste = creer("ul", "list-group list-group-flush mb-3");
            liees.forEach(function (t) {
                liste.appendChild(creerLigneTache(t));
            });
            corps.appendChild(liste);
        }

        // Boutons
        var actions = creer("div", "d-flex gap-2 mt-auto");
        var ajouter = creer("button", "btn btn-sm btn-outline-primary flex-grow-1", "Ajouter une tâche");
        ajouter.type = "button";
        ajouter.addEventListener("click", function () {
            projetPreselectionne = projet.id;
            bootstrap.Modal.getOrCreateInstance(modalTacheEl).show();
        });
        var supprimer = creer("button", "btn btn-sm btn-outline-danger");
        supprimer.type = "button";
        supprimer.setAttribute("aria-label", "Supprimer le projet « " + projet.nom + " »");
        supprimer.appendChild(creer("i", "bi bi-trash"));
        supprimer.addEventListener("click", function () {
            supprimerProjet(projet.id);
        });
        actions.appendChild(ajouter);
        actions.appendChild(supprimer);
        corps.appendChild(actions);

        carte.appendChild(corps);
        col.appendChild(carte);
        return col;
    }

    /* ---------- Affichage ---------- */
    function afficher() {
        var terme = recherche.trim().toLowerCase();

        // Un projet est visible si son nom, sa description ou l'une de ses tâches correspond
        var visibles = projets.filter(function (p) {
            if (p.nom.toLowerCase().indexOf(terme) !== -1) return true;
            if ((p.description || "").toLowerCase().indexOf(terme) !== -1) return true;
            return tachesDuProjet(p.id).some(function (t) {
                return t.titre.toLowerCase().indexOf(terme) !== -1;
            });
        });

        rangee.innerHTML = "";
        visibles.forEach(function (p) {
            rangee.appendChild(creerCarte(p));
        });

        if (visibles.length === 0) {
            vide.textContent = terme
                ? "Aucun projet ne correspond à « " + recherche.trim() + " »."
                : "Aucun projet pour le moment. Cliquez sur « Nouveau projet » pour commencer.";
            vide.classList.remove("d-none");
        } else {
            vide.classList.add("d-none");
        }

        // Sous-titre : compteur
        var actifs = projets.filter(function (p) {
            var liees = tachesDuProjet(p.id);
            return liees.some(function (t) { return t.statut !== "done"; });
        }).length;
        sousTitre.textContent = projets.length
            ? pluriel(projets.length, "projet") + " · " + actifs + " avec des tâches à faire"
            : "";
    }

    /* ---------- Actions ---------- */
    function ajouterProjet(donnees) {
        projets.push({
            id: nouvelId("p"),
            nom: donnees.nom,
            description: donnees.description,
            couleur: donnees.couleur,
            creeLe: new Date().toISOString()
        });
        ecrire(CLE_PROJETS, projets);
        afficher();
    }

    function supprimerProjet(id) {
        var projet = projets.find(function (p) { return p.id === id; });
        if (!projet) return;
        var nb = tachesDuProjet(id).length;
        var message = "Supprimer le projet « " + projet.nom + " » ?";
        if (nb) message += "\nSes " + pluriel(nb, "tâche") + " seront conservée" + (nb > 1 ? "s" : "") +
            " dans « Mes tâches », sans projet.";
        if (!window.confirm(message)) return;

        projets = projets.filter(function (p) { return p.id !== id; });
        // On détache les tâches au lieu de les perdre
        taches.forEach(function (t) {
            if (t.projet === id) t.projet = "";
        });
        ecrire(CLE_PROJETS, projets);
        ecrire(CLE_TACHES, taches);
        afficher();
    }

    function ajouterTache(donnees) {
        taches.push({
            id: nouvelId("t"),
            titre: donnees.titre,
            priorite: donnees.priorite,
            echeance: donnees.echeance,
            duree: donnees.duree,
            statut: donnees.statut,
            projet: donnees.projet,
            creeLe: new Date().toISOString()
        });
        ecrire(CLE_TACHES, taches);
        afficher();
    }

    function changerStatut(id, statut) {
        taches.forEach(function (t) {
            if (t.id === id) t.statut = statut;
        });
        ecrire(CLE_TACHES, taches);
        afficher();
    }

    /* ---------- Formulaire "Nouveau projet" ---------- */
    formProjet.addEventListener("submit", function (e) {
        e.preventDefault();

        var nom = formProjet.nom.value.trim();
        if (!nom) {
            formProjet.nom.focus();
            return;
        }

        ajouterProjet({
            nom: nom,
            description: formProjet.description.value.trim(),
            couleur: formProjet.couleur.value
        });

        formProjet.reset();
        var modal = bootstrap.Modal.getInstance(modalProjetEl);
        if (modal) modal.hide();
    });

    modalProjetEl.addEventListener("shown.bs.modal", function () {
        formProjet.nom.focus();
    });
    modalProjetEl.addEventListener("hidden.bs.modal", function () {
        formProjet.reset();
    });

    /* ---------- Formulaire "Ajouter une tâche" ---------- */
    formTache.addEventListener("submit", function (e) {
        e.preventDefault();

        var titre = formTache.titre.value.trim();
        if (!titre) {
            formTache.titre.focus();
            return;
        }

        var duree = parseInt(formTache.duree.value, 10);

        ajouterTache({
            titre: titre,
            priorite: formTache.priorite.value,
            echeance: formTache.echeance.value,
            duree: isNaN(duree) ? 0 : duree,
            statut: formTache.statut.value,
            projet: selectProjet.value
        });

        formTache.reset();
        var modal = bootstrap.Modal.getInstance(modalTacheEl);
        if (modal) modal.hide();
    });

    modalTacheEl.addEventListener("show.bs.modal", function () {
        remplirSelectProjet(projetPreselectionne);
    });
    modalTacheEl.addEventListener("shown.bs.modal", function () {
        formTache.titre.focus();
    });
    modalTacheEl.addEventListener("hidden.bs.modal", function () {
        formTache.reset();
        projetPreselectionne = "";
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
    remplirSelectProjet("");
    afficher();
})();
