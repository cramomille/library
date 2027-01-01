// ==================================================
// RÉGLAGES
// ==================================================

const CLE = "bibliotheque";                          // étagères et livres
const CLE_ETIQUETTES = "bibliotheque-etiquettes";
const CLE_GIT = "bibliotheque-git";                  // dernier fichier GitHub lu
const ECHELLE = 1;                                   // pixels à l'écran pour 1 mm
const TAGS = ["bd", "manga", "fantasy", "sci-fi", "historique"];

const CHAMPS_INFOS = ["auteur", "annee", "titre", "serie", "tome", "tags", "commentaire"];
const CHAMPS_APPARENCE = ["affiche", "sens", "posTome", "largeur", "hauteur"];


// ==================================================
// ÉLÉMENTS DE LA PAGE
// ==================================================

const conteneur = document.getElementById("etageres");
const barreTags = document.getElementById("tags");
const fiche = document.getElementById("fiche");
const formulaire = fiche.querySelector("form");
const apparence = document.getElementById("apparence");
const boutonApparence = document.getElementById("modifier-apparence");
const fichier = document.getElementById("fichier");


// ==================================================
// ÉTAT
// ==================================================

let etages = charger();                              // une liste de livres par étage
let etiquettes = JSON.parse(localStorage.getItem(CLE_ETIQUETTES)) ?? [];
let livreEnCours = null;                             // null = nouveau livre
let glissement = false;                              // un livre est en main
const selectionTags = new Set();                     // vide = "all"


// ==================================================
// SAUVEGARDE
// ==================================================

function estValide(donnees) {
    return Array.isArray(donnees) && donnees.length > 0 &&
        donnees.every(Array.isArray);
}

function charger() {
    const donnees = JSON.parse(localStorage.getItem(CLE));

    // bibliothèque enregistrée, sinon quatre étages vides
    return estValide(donnees)
        ? donnees.map(etage => etage.filter(Boolean))
        : [[], [], [], []];
}

function enregistrer() {
    localStorage.setItem(CLE, JSON.stringify(etages));
    document.getElementById("invite")?.remove();
}

function enregistrerEtiquettes() {
    localStorage.setItem(CLE_ETIQUETTES, JSON.stringify(etiquettes));
}

// accepte les anciens fichiers (étages seuls) et le format actuel
function lireBibliotheque(donnees) {
    const liste = Array.isArray(donnees) ? donnees : donnees?.etages;

    if (!estValide(liste)) return null;

    return {
        etages: liste.map(etage => etage.filter(Boolean)),
        etiquettes: donnees.etiquettes ?? null
    };
}

// remplace la bibliothèque de l'appareil
function appliquer(bibli) {
    etages = bibli.etages;

    if (bibli.etiquettes) {
        etiquettes = bibli.etiquettes;
        enregistrerEtiquettes();
    }

    enregistrer();
    afficher();
}


// ==================================================
// COULEURS
// ==================================================

function cmjnVersHex([c, m, j, n]) {
    return "#" + [c, m, j]
        .map(v => Math.round(255 * (1 - v / 100) * (1 - n / 100))
            .toString(16).padStart(2, "0"))
        .join("");
}

// sert aux livres créés avant la saisie en CMJN
function hexVersCmjn(hex) {
    const rvb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const n = 1 - Math.max(...rvb);

    return [
        ...rvb.map(v => n === 1 ? 0 : Math.round((1 - v - n) / (1 - n) * 100)),
        Math.round(n * 100)
    ];
}

// couleur moyenne d'un dégradé
function melanger(a, b) {
    return "#" + [1, 3, 5]
        .map(i => Math.round(
            (parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2
        ).toString(16).padStart(2, "0"))
        .join("");
}

// texte sombre sur fond clair, blanc sur fond foncé
function couleurTexte(hex) {
    const [r, v, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * v + 0.114 * b > 150 ? "#222" : "#fff";
}


// ==================================================
// TAGS
// ==================================================

function listeTags(livre) {
    return (livre.tags ?? "")
        .split(",")
        .map(t => t.trim().toLowerCase())
        .filter(Boolean);
}

// le livre possède-t-il tous les tags sélectionnés ?
function correspond(livre) {
    const tags = listeTags(livre);
    return [...selectionTags].every(t => tags.includes(t));
}

function actualiserTags() {
    // boutons : "all" puis les tags
    barreTags.replaceChildren(...[null, ...TAGS].map(tag => {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.textContent = tag ?? "all";

        const actif = tag ? selectionTags.has(tag) : selectionTags.size === 0;
        bouton.classList.toggle("actif", actif);

        bouton.onclick = () => {
            if (!tag) selectionTags.clear();
            else if (selectionTags.has(tag)) selectionTags.delete(tag);
            else selectionTags.add(tag);

            actualiserTags();
        };

        return bouton;
    }));

    // grise les livres qui ne correspondent pas
    const livres = new Map(etages.flat().map(l => [l.id, l]));

    conteneur.querySelectorAll(".livre").forEach(element => {
        element.classList.toggle("grise", !correspond(livres.get(element.dataset.id)));
    });

    actualiserComptes();
}


// ==================================================
// ÉTIQUETTES ET COMPTES
// ==================================================

// écrire "null" dans une étiquette la masque
function estMasquee(i) {
    return (etiquettes[i] ?? "").toLowerCase() === "null";
}

function creerPied(i) {
    const pied = document.createElement("div");
    pied.className = "pied";

    if (estMasquee(i)) {
        pied.classList.add("masque");

        // cliquer à cet endroit fait revenir l'étiquette
        pied.onclick = () => {
            etiquettes[i] = "";
            enregistrerEtiquettes();
            afficher();
        };

        return pied;
    }

    const champ = document.createElement("span");
    champ.className = "etiquette";
    champ.contentEditable = "plaintext-only";
    champ.spellcheck = false;
    champ.textContent = etiquettes[i] ?? "";

    champ.addEventListener("input", () => {
        etiquettes[i] = champ.textContent.trim();
        enregistrerEtiquettes();
    });

    champ.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            e.preventDefault();
            champ.blur();
        }
    });

    champ.addEventListener("blur", () => {
        if (estMasquee(i)) afficher();
    });

    const compte = document.createElement("span");   // rempli par actualiserComptes

    pied.append(champ, compte);
    return pied;
}

function actualiserComptes() {
    conteneur.querySelectorAll(".pied").forEach((pied, i) => {
        if (pied.classList.contains("masque")) return;

        // cet étage + les étages sans étiquette juste en dessous
        const livres = [...etages[i]];
        for (let j = i + 1; j < etages.length && estMasquee(j); j++) {
            livres.push(...etages[j]);
        }

        const choisis = livres.filter(correspond).length;

        pied.lastElementChild.textContent = selectionTags.size > 0
            ? `, ${choisis} / ${livres.length} vol.`
            : `, ${livres.length} vol.`;
    });
}


// ==================================================
// AFFICHAGE
// ==================================================

// auteurice, titre ou série, selon le choix
function texteTranche(livre) {
    if (livre.affiche === "auteur") return livre.auteur ?? "";
    if (livre.affiche === "serie") return livre.serie ?? "";
    return livre.titre ?? "";
}

// taille du texte par défaut : 60 % de la largeur du livre
function tailleAuto(largeur) {
    return Math.round(largeur * ECHELLE * 0.6);
}

function creerLivre(livre) {
    const element = document.createElement("div");
    element.tabIndex = 0;
    element.className = "livre";
    element.dataset.id = livre.id;
    element.style.width = `${livre.largeur * ECHELLE}px`;
    element.style.height = `${livre.hauteur * ECHELLE}px`;
    
    const taille = Number(livre.taille) || tailleAuto(livre.largeur);
    element.style.fontSize = `${taille}px`;

    const fin = livre.couleur2 || livre.couleur;
    element.style.background = `linear-gradient(${livre.couleur}, ${fin})`;
    element.style.color = cmjnVersHex(livre.cmjnTexte ?? [0, 0, 0, 0]);

    const titre = document.createElement("span");
    titre.className = `titre ${livre.sens}`;
    titre.textContent = texteTranche(livre);

    const tome = document.createElement("span");
    tome.className = `tome ${livre.posTome}`;
    tome.textContent = livre.tome;

    element.append(titre, tome);

    element.addEventListener("click", () => {
        // pas de fiche à la fin d'un déplacement
        if (!element.dataset.deplace) ouvrirFiche(livre);
    });

    element.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            e.preventDefault();
            ouvrirFiche(livre);
        }
    });

    rendreDeplacable(element);

    return element;
}

// une planche sous chaque rangée, et l'étiquette sous la première
function tracerPlanches() {
    conteneur.querySelectorAll(".etage").forEach(etage => {
        etage.querySelectorAll(".planche").forEach(p => p.remove());

        const bas = [...new Set([...etage.querySelectorAll(".livre")]
            .map(l => l.offsetTop + l.offsetHeight))];

        bas.forEach(y => {
            const planche = document.createElement("div");
            planche.className = "planche";
            planche.style.top = `${y}px`;
            etage.append(planche);
        });

        // étagère coupée : l'étiquette remonte sous le premier morceau
        const pied = etage.nextElementSibling;
        const decalage = bas.length > 1
            ? etage.offsetHeight - Math.min(...bas) - 2
            : 0;

        pied.style.top = `-${decalage}px`;
    });
}

// reconstruit toute la bibliothèque
function afficher() {
    conteneur.replaceChildren(...etages.flatMap((livres, i) => {
        const etage = document.createElement("div");
        etage.className = "etage";

        // d'abord le groupe de gauche, puis celui de droite
        const ordre = [
            ...livres.filter(l => !l.droite),
            ...livres.filter(l => l.droite)
        ];

        etage.append(...ordre.map(livre => {
            const element = creerLivre(livre);
            element.classList.toggle("droite", Boolean(livre.droite));
            return element;
        }));

        // le premier livre de droite pousse son groupe au bout
        const premier = etage.querySelector(".livre.droite");
        if (premier) premier.style.marginLeft = "auto";

        return [etage, creerPied(i)];
    }));

    actualiserTags();
    tracerPlanches();
}


// ==================================================
// DÉPLACEMENT DES LIVRES
// ==================================================

function rendreDeplacable(element) {
    element.addEventListener("contextmenu", e => e.preventDefault());
    element.addEventListener("dragstart", e => e.preventDefault());

    element.addEventListener("pointerdown", depart => {
        if (depart.button !== 0 || !depart.isPrimary) return;

        // à la souris : pas de sélection de texte
        if (depart.pointerType === "mouse") {
            depart.preventDefault();
            window.getSelection().removeAllRanges();
        }

        const tactile = depart.pointerType === "touch";
        const rect = element.getBoundingClientRect();
        let copie = null;                            // le livre qui suit le pointeur
        let attente = null;

        function commencer(x, y) {
            glissement = true;
            document.body.classList.add("glisse");
            copie = element.cloneNode(true);
            Object.assign(copie.style, {
                position: "fixed", zIndex: 10, margin: 0, pointerEvents: "none"
            });
            document.body.appendChild(copie);
            element.style.visibility = "hidden";
            suivre(x, y);
        }

        function suivre(x, y) {
            copie.style.left = `${x - (depart.clientX - rect.left)}px`;
            copie.style.top = `${y - (depart.clientY - rect.top)}px`;
        }

        function bouger(e) {
            const distance = Math.hypot(
                e.clientX - depart.clientX, e.clientY - depart.clientY
            );

            if (copie) suivre(e.clientX, e.clientY);
            else if (tactile && distance > 10) terminer();   // on fait défiler la page
            else if (!tactile && distance > 5) commencer(e.clientX, e.clientY);
        }

        function lacher(e) {
            if (copie) {
                poser(element, e.clientX, e.clientY);
                element.dataset.deplace = "oui";
                setTimeout(() => delete element.dataset.deplace, 50);
            }
            terminer();
        }

        function terminer() {
            clearTimeout(attente);
            copie?.remove();
            element.style.visibility = "";
            glissement = false;
            document.body.classList.remove("glisse");
            document.removeEventListener("pointermove", bouger);
            document.removeEventListener("pointerup", lacher);
            document.removeEventListener("pointercancel", terminer);
        }

        document.addEventListener("pointermove", bouger);
        document.addEventListener("pointerup", lacher);
        document.addEventListener("pointercancel", terminer);

        // sur téléphone : appui long
        if (tactile) {
            attente = setTimeout(() => commencer(depart.clientX, depart.clientY), 250);
        }
    });
}

function poser(element, x, y) {
    const marge = 10;                                // tolérance en pixels

    const etage = [...conteneur.querySelectorAll(".etage")].find(e => {
        const r = e.getBoundingClientRect();

        return x >= r.left - marge && x <= r.right + marge &&
               y >= r.top - marge && y <= r.bottom + marge;
    });

    // lâché hors des étages : le livre reste à sa place
    if (!etage) return;

    const autres = [...etage.querySelectorAll(":scope > .livre")]
        .filter(l => l !== element);

    // rangée visée (utile sur téléphone)
    const basDe = l => Math.round(l.getBoundingClientRect().bottom);
    const rangees = [...new Set(autres.map(basDe))].sort((a, b) => a - b);
    const rangee = rangees.find(b => y <= b + 7) ?? rangees.at(-1);
    const dansRangee = autres.filter(l => Math.abs(basDe(l) - rangee) <= 2);

    // bords du trou entre les deux groupes
    const cadre = etage.getBoundingClientRect();
    const finGauche = Math.max(cadre.left, ...dansRangee
        .filter(l => !l.classList.contains("droite"))
        .map(l => l.getBoundingClientRect().right));
    const debutDroite = Math.min(cadre.right, ...dansRangee
        .filter(l => l.classList.contains("droite"))
        .map(l => l.getBoundingClientRect().left));

    // côté le plus proche du pointeur
    const aDroite = x - finGauche > debutDroite - x;

    // premier livre du même côté situé après le pointeur
    let suivant = autres
        .filter(l => l.classList.contains("droite") === aDroite)
        .find(l => {
            const r = l.getBoundingClientRect();

            return basDe(l) > rangee + 2 ||
                (Math.abs(basDe(l) - rangee) <= 2 && x < r.left + r.width / 2);
        });

    // à la fin du groupe de gauche = juste avant le groupe de droite
    if (!suivant && !aDroite) {
        suivant = autres.find(l => l.classList.contains("droite"));
    }

    // le côté est enregistré avec le livre
    etages.flat().find(l => l.id === element.dataset.id).droite = aDroite;

    etage.insertBefore(element, suivant ?? null);
    memoriserPositions();
}

// relit l'ordre des livres dans la page et l'enregistre
function memoriserPositions() {
    const livres = new Map(etages.flat().map(l => [l.id, l]));

    etages = [...conteneur.querySelectorAll(".etage")].map(etage =>
        [...etage.querySelectorAll(":scope > .livre")]
            .map(e => livres.get(e.dataset.id))
            .filter(Boolean)
    );

    enregistrer();
    afficher();
}


// ==================================================
// FICHE D'UN LIVRE
// ==================================================

// numero : 1 = couleur principale, 2 = fin du dégradé
function lireEncres(numero) {
    return ["c", "m", "j", "n"].map(e =>
        Number(formulaire.elements[e + numero].value)
    );
}

function remplirEncres(numero, valeurs) {
    ["c", "m", "j", "n"].forEach((e, i) =>
        formulaire.elements[e + numero].value = valeurs[i]
    );
}

function lireChamps(noms) {
    return Object.fromEntries(
        noms.map(nom => [nom, formulaire.elements[nom].value])
    );
}

function actualiserApercu() {
    const degrade = formulaire.elements.degrade.checked;
    const debut = cmjnVersHex(lireEncres(1));
    const fin = degrade ? cmjnVersHex(lireEncres(2)) : debut;
    const apercu = document.getElementById("apercu");

    document.getElementById("seconde").style.display = degrade ? "" : "none";
    document.getElementById("apercu").style.background =
        `linear-gradient(to right, ${debut}, ${fin})`;
    
    apercu.textContent = texteTranche(lireChamps(["affiche", "auteur", "titre", "serie"])) || "aperçu";
    apercu.style.color = cmjnVersHex(lireEncres(3));
}

function montrerApparence(visible) {
    apparence.hidden = !visible;
    apparence.disabled = !visible;                   // champs ignorés si masqués
    boutonApparence.hidden = visible;

    // série et tome : masqués s'ils sont vides sur un livre existant
    formulaire.querySelectorAll(".optionnel").forEach(label => {
        const rempli = label.querySelector("input").value !== "";
        label.style.display = visible || rempli ? "" : "none";
    });
}

function afficherChoixTags() {
    const champ = formulaire.elements.tags;
    const choisis = listeTags({ tags: champ.value });

    document.getElementById("choix-tags").replaceChildren(...TAGS.map(tag => {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.textContent = tag;
        bouton.classList.toggle("actif", choisis.includes(tag));

        bouton.onclick = () => {
            champ.value = (choisis.includes(tag)
                ? choisis.filter(t => t !== tag)
                : [...choisis, tag]
            ).join(", ");

            afficherChoixTags();
        };

        return bouton;
    }));
}

// livre = null pour un nouveau livre
function ouvrirFiche(livre) {
    livreEnCours = livre;

    const valeurs = {
        affiche: "titre", sens: "bas", posTome: "bas",
        largeur: 20, hauteur: 200, ...livre
    };

    [...CHAMPS_INFOS, ...CHAMPS_APPARENCE].forEach(nom =>
        formulaire.elements[nom].value = valeurs[nom] ?? ""
    );

    remplirEncres(1, valeurs.cmjn
        ?? (valeurs.couleur ? hexVersCmjn(valeurs.couleur) : [0, 70, 60, 5]));
    remplirEncres(2, valeurs.cmjn2 ?? [0, 20, 80, 0]);
    remplirEncres(3, valeurs.cmjnTexte ?? [0, 0, 0, 0]);
    formulaire.elements.degrade.checked = Boolean(valeurs.couleur2);
    formulaire.elements.taille.value = valeurs.taille || tailleAuto(valeurs.largeur);

    actualiserApercu();
    afficherChoixTags();
    montrerApparence(!livre);
    document.getElementById("supprimer").hidden = !livre;
    fiche.showModal();
}

function enregistrerFiche(evenement) {
    evenement.preventDefault();

    const saisie = lireChamps(CHAMPS_INFOS);

    if (!apparence.disabled) {
        const degrade = formulaire.elements.degrade.checked;

        Object.assign(saisie, lireChamps(CHAMPS_APPARENCE), {
            cmjn: lireEncres(1),
            cmjn2: lireEncres(2),
            cmjnTexte: lireEncres(3),
            couleur: cmjnVersHex(lireEncres(1)),
            couleur2: degrade ? cmjnVersHex(lireEncres(2)) : ""
        });

        const { largeur, taille } = formulaire.elements;

        // "" = taille automatique
        saisie.taille = Number(taille.value) === tailleAuto(largeur.value)
            ? "" : taille.value;
    }

    if (livreEnCours) {
        Object.assign(livreEnCours, saisie);
    } else {
        // nouveau livre : ajouté au premier étage
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
        etages[0].push({ id, ...saisie });
    }

    enregistrer();
    afficher();
    fiche.close();
}

function supprimerLivre() {
    if (!confirm("Supprimer ce livre ?")) return;

    etages = etages.map(livres => livres.filter(l => l !== livreEnCours));
    enregistrer();
    afficher();
    fiche.close();
}


// ==================================================
// EXPORTER / IMPORTER
// ==================================================

function exporter() {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(
        new Blob([JSON.stringify({ etiquettes, etages }, null, 2)], { type: "application/json" })
    );
    lien.download = "bibliotheque.json";
    lien.click();
    URL.revokeObjectURL(lien.href);
}

async function importer() {
    if (!fichier.files[0]) return;

    try {
        const bibli = lireBibliotheque(JSON.parse(await fichier.files[0].text()));

        if (!bibli) throw new Error("format invalide");

        if (confirm("Remplacer la bibliothèque actuelle ?")) appliquer(bibli);
    } catch (erreur) {
        console.error(erreur);
        alert("Ce fichier n'est pas une bibliothèque valide.");
    }

    fichier.value = "";                              // permet de réimporter le même fichier
}


// ==================================================
// BOUTONS ET ÉVÉNEMENTS
// ==================================================

document.getElementById("bouton-tags").onclick = () => {
    barreTags.hidden = !barreTags.hidden;

    document.getElementById("actions")
    .classList.toggle("mode-tags", !barreTags.hidden);

    // fermer la barre annule le filtre
    if (barreTags.hidden) {
        selectionTags.clear();
        actualiserTags();
    }
};

document.getElementById("ajouter").onclick = () => ouvrirFiche(null);

document.getElementById("ajouter-etage").onclick = () => {
    etages.push([]);
    enregistrer();
    afficher();
};

document.getElementById("retirer-etage").onclick = () => {
    if (etages.length === 1 || etages.at(-1).length > 0) {
        alert("Seul un dernier étage vide peut être retiré.");
        return;
    }

    etages.pop();
    etiquettes.length = etages.length;
    enregistrerEtiquettes();
    enregistrer();
    afficher();
};

document.getElementById("exporter").onclick = exporter;
document.getElementById("importer").onclick = () => fichier.click();
fichier.onchange = importer;

formulaire.addEventListener("submit", enregistrerFiche);
apparence.addEventListener("input", actualiserApercu);
boutonApparence.onclick = () => montrerApparence(true);
document.getElementById("supprimer").onclick = supprimerLivre;
document.getElementById("annuler").onclick = () => fiche.close();

window.addEventListener("resize", tracerPlanches);

// largeur modifiée : taille du texte recalculée
formulaire.elements.largeur.addEventListener("input", () => {
    formulaire.elements.taille.value = tailleAuto(formulaire.elements.largeur.value);
});

// empêche la page de défiler pendant qu'on tient un livre
document.addEventListener("touchmove", e => {
    if (glissement) e.preventDefault();
}, { passive: false });


// ==================================================
// DÉMARRAGE
// ==================================================

async function demarrer() {
    afficher();

    try {
        const reponse = await fetch("public/bibliotheque.json", { cache: "no-store" });

        if (reponse.ok) {
            const texte = await reponse.text();
            const bibli = lireBibliotheque(JSON.parse(texte));

            // fichier GitHub nouveau ou modifié depuis la dernière visite ?
            if (bibli && texte !== localStorage.getItem(CLE_GIT)) {
                const local = localStorage.getItem(CLE);
                const identique = local === JSON.stringify(bibli.etages) &&
                    (!bibli.etiquettes ||
                     JSON.stringify(bibli.etiquettes) === JSON.stringify(etiquettes));

                if (local === null || identique ||
                    confirm("La bibliothèque GitHub a changé. Remplacer celle de cet appareil ?")) {
                    appliquer(bibli);
                }

                localStorage.setItem(CLE_GIT, texte);
            }
            return;
        }
    } catch (erreur) {
        console.error(erreur);
    }

    // ni fichier GitHub, ni bibliothèque sur cet appareil
    if (localStorage.getItem(CLE) === null) {
        const invite = document.createElement("button");
        invite.id = "invite";
        invite.textContent = "ouvrir un fichier de bibliothèque";
        invite.onclick = () => fichier.click();
        conteneur.before(invite);
    }
}

demarrer();



// Effet de mouvement des livres sur le téléphone également
(() => {
    const mobile = window.matchMedia("(max-width: 600px)");
    let depart = null;
    let leve = null;
    let balayage = false;

    function lever(livre) {
        if (livre === leve) return;
        leve = livre;

        // on remet tout en place
        conteneur.querySelectorAll(".leve, .pousse-gauche, .pousse-droite")
            .forEach(l => l.classList.remove("leve", "pousse-gauche", "pousse-droite"));

        if (!livre) return;

        const bas = l => l.offsetTop + l.offsetHeight;
        const livres = [...livre.parentElement.querySelectorAll(":scope > .livre")];
        const position = livres.indexOf(livre);

        livres.forEach((l, i) => {
            if (bas(l) !== bas(livre)) return;   // autre rangée : ne bouge pas

            l.classList.add(
                i < position ? "pousse-gauche" :
                i > position ? "pousse-droite" : "leve"
            );
        });
    }

    function fin() {
        lever(null);
        depart = null;
        balayage = false;
    }

    document.addEventListener("touchstart", (e) => {
        fin();
        if (!mobile.matches || e.touches.length !== 1) return;
        if (!e.target.closest(".etage")) return;
        depart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });

    document.addEventListener("touchmove", (e) => {
        if (!depart) return;
        // on laisse la main au déplacement de livre
        if (e.touches.length !== 1 || document.body.classList.contains("glisse")) return fin();

        const { clientX: x, clientY: y } = e.touches[0];

        if (!balayage) {
            const dx = Math.abs(x - depart.x);
            const dy = Math.abs(y - depart.y);
            if (Math.hypot(dx, dy) < 8) return;   // simple tremblement
            if (dy > dx) return fin();            // défilement de la page
            balayage = true;
        }

        const livre = document.elementFromPoint(x, y)?.closest(".livre");
        if (livre) lever(livre);
    }, { passive: true });

    document.addEventListener("touchend", fin);
    document.addEventListener("touchcancel", fin);
})();