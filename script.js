const CLE = "bibliotheque";
const ECHELLE = 0.8; // pixels à l'écran pour 1 mm
const TAGS = ["bd", "fantasy", "sci-fi"];

const conteneur = document.getElementById("etageres");
const fiche = document.getElementById("fiche");
const formulaire = fiche.querySelector("form");
const fichier = document.getElementById("fichier");
const apparence = document.getElementById("apparence");
const boutonApparence = document.getElementById("modifier-apparence");

const champsInfos = ["auteur", "titre", "annee", "tags", "commentaire"];
const champsApparence = ["affiche", "sens", "tome", "posTome", "largeur", "hauteur"];

let etages = charger();
let livreEnCours = null; // null = nouveau livre
let glissement = false;


// ==================================================
// SAUVEGARDE
// ==================================================

function estValide(donnees) {
    return Array.isArray(donnees) && donnees.length > 0 &&
        donnees.every(Array.isArray);
}

function charger() {
    const donnees = JSON.parse(localStorage.getItem(CLE));

    return estValide(donnees)
        ? donnees.map(etage => etage.filter(Boolean))
        : [[], [], [], []];
}

function enregistrer() {
    localStorage.setItem(CLE, JSON.stringify(etages));
    document.getElementById("invite")?.remove();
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

function hexVersCmjn(hex) {
    const rvb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const n = 1 - Math.max(...rvb);

    return [
        ...rvb.map(v => n === 1 ? 0 : Math.round((1 - v - n) / (1 - n) * 100)),
        Math.round(n * 100)
    ];
}

function melanger(a, b) {
    return "#" + [1, 3, 5]
        .map(i => Math.round(
            (parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2
        ).toString(16).padStart(2, "0"))
        .join("");
}

function couleurTexte(hex) {
    const [r, v, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * v + 0.114 * b > 150 ? "#222" : "#fff";
}


// ==================================================
// AFFICHAGE
// ==================================================

function creerLivre(livre) {
    const element = document.createElement("div");
    element.tabIndex = 0;
    element.className = "livre";
    element.dataset.id = livre.id;
    element.style.width = `${livre.largeur * ECHELLE}px`;
    element.style.height = `${livre.hauteur * ECHELLE}px`;

    const fin = livre.couleur2 || livre.couleur;
    element.style.background = `linear-gradient(${livre.couleur}, ${fin})`;
    element.style.color = couleurTexte(melanger(livre.couleur, fin));

    const titre = document.createElement("span");
    titre.className = `titre ${livre.sens}`;
    titre.textContent = livre.affiche === "auteur" ? livre.auteur : livre.titre;

    const tome = document.createElement("span");
    tome.className = `tome ${livre.posTome}`;
    tome.textContent = livre.tome;

    element.append(titre, tome);

    element.addEventListener("click", () => {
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

// ---------- Tags ----------

const barreTags = document.getElementById("tags");
const selectionTags = new Set();

function listeTags(livre) {
    return (livre.tags ?? "")
        .split(",")
        .map(t => t.trim().toLowerCase())
        .filter(Boolean);
}

function actualiserTags() {
    const tous = TAGS;

    barreTags.replaceChildren(...[null, ...tous].map(tag => {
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

    const livres = new Map(etages.flat().map(l => [l.id, l]));

    conteneur.querySelectorAll(".livre").forEach(element => {
        const tags = listeTags(livres.get(element.dataset.id));

        element.classList.toggle(
            "grise",
            ![...selectionTags].every(t => tags.includes(t))
        );
    });
}

document.getElementById("bouton-tags").onclick = () => {
    barreTags.hidden = !barreTags.hidden;

    if (barreTags.hidden) {
        selectionTags.clear();
        actualiserTags();
    }
};


// ---------- Étiquettes ----------

const CLE_ETIQUETTES = "bibliotheque-etiquettes";
let etiquettes = JSON.parse(localStorage.getItem(CLE_ETIQUETTES)) ?? [];

function enregistrerEtiquettes() {
    localStorage.setItem(CLE_ETIQUETTES, JSON.stringify(etiquettes));
}

function estMasquee(i) {
    return (etiquettes[i] ?? "").toLowerCase() === "null";
}

function creerPied(i) {
    const pied = document.createElement("div");
    pied.className = "pied";

    if (estMasquee(i)) {
        pied.classList.add("masque");
        pied.onclick = () => {          // cliquer à cet endroit la fait revenir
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

    // cette étagère + les étagères sans étiquette juste en dessous
    let total = etages[i].length;
    for (let j = i + 1; j < etages.length && estMasquee(j); j++) {
        total += etages[j].length;
}

    const compte = document.createElement("span");
    compte.textContent = `, ${total} vol.`;

    pied.append(champ, compte);
    return pied;
}

// accepte les anciens fichiers et le nouveau format
function lireBibliotheque(donnees) {
    const liste = Array.isArray(donnees) ? donnees : donnees?.etages;

    if (!estValide(liste)) return null;

    return {
        etages: liste.map(etage => etage.filter(Boolean)),
        etiquettes: donnees.etiquettes ?? null
    };
}

function appliquer(bibli) {
    etages = bibli.etages;

    if (bibli.etiquettes) {
        etiquettes = bibli.etiquettes;
        enregistrerEtiquettes();
    }

    enregistrer();
    afficher();
}

// une planche sous chaque rangée de livres
function tracerPlanches() {
    conteneur.querySelectorAll(".etage").forEach(etage => {
        etage.querySelectorAll(".planche").forEach(p => p.remove());

        const bas = new Set([...etage.querySelectorAll(".livre")]
            .map(l => l.offsetTop + l.offsetHeight));

        bas.forEach(y => {
            const planche = document.createElement("div");
            planche.className = "planche";
            planche.style.top = `${y}px`;
            etage.append(planche);
        });
    });
}

window.addEventListener("resize", tracerPlanches);

function afficher() {
    conteneur.replaceChildren(...etages.flatMap((livres, i) => {
        const etage = document.createElement("div");
        etage.className = "etage";
        etage.append(...livres.map(creerLivre));
        return [etage, creerPied(i)];
    }));

    actualiserTags();
    tracerPlanches();
}


// ==================================================
// DÉPLACEMENT
// ==================================================

// empêche la page de défiler pendant qu'on tient un livre
document.addEventListener("touchmove", e => {
    if (glissement) e.preventDefault();
}, { passive: false });

function rendreDeplacable(element) {
    element.addEventListener("contextmenu", e => e.preventDefault());

    element.addEventListener("pointerdown", depart => {
        if (depart.button !== 0 || !depart.isPrimary) return;

        const tactile = depart.pointerType === "touch";
        const rect = element.getBoundingClientRect();
        let copie = null;
        let attente = null;

        function commencer(x, y) {
            glissement = true;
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
            else if (tactile && distance > 10) terminer();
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
    const marge = 10; // tolérance en pixels autour d'une étagère

    const etage = [...conteneur.querySelectorAll(".etage")].find(e => {
        const r = e.getBoundingClientRect();

        return x >= r.left - marge && x <= r.right + marge &&
               y >= r.top - marge && y <= r.bottom + marge;
    });

    // lâché hors des étagères : le livre reste à sa place
    if (!etage) return;

    const autres = [...etage.querySelectorAll(":scope > .livre")]
        .filter(l => l !== element);

    const basDe = l => Math.round(l.getBoundingClientRect().bottom);
    const rangees = [...new Set(autres.map(basDe))].sort((a, b) => a - b);
    const rangee = rangees.find(b => y <= b + 7) ?? rangees.at(-1);

    const suivant = autres.find(l => {
        const r = l.getBoundingClientRect();

        return basDe(l) > rangee + 2 ||
            (Math.abs(basDe(l) - rangee) <= 2 && x < r.left + r.width / 2);
    });

    etage.insertBefore(element, suivant ?? null);
    memoriserPositions();
}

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

function actualiserApercu() {
    const degrade = formulaire.elements.degrade.checked;
    const debut = cmjnVersHex(lireEncres(1));
    const fin = degrade ? cmjnVersHex(lireEncres(2)) : debut;

    document.getElementById("seconde").style.display = degrade ? "" : "none";
    document.getElementById("apercu").style.background =
        `linear-gradient(to right, ${debut}, ${fin})`;
}

function montrerApparence(visible) {
    apparence.hidden = !visible;
    apparence.disabled = !visible;
    boutonApparence.hidden = visible;
}

function afficherChoixTags() {
    const champ = formulaire.elements.tags;
    const choisis = listeTags({ tags: champ.value });
    const tous = TAGS;

    document.getElementById("choix-tags").replaceChildren(...tous.map(tag => {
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

function ouvrirFiche(livre) {
    livreEnCours = livre;

    const valeurs = {
        affiche: "titre", sens: "bas", posTome: "bas",
        largeur: 20, hauteur: 200, ...livre
    };

    [...champsInfos, ...champsApparence].forEach(nom =>
        formulaire.elements[nom].value = valeurs[nom] ?? ""
    );

    remplirEncres(1, valeurs.cmjn
        ?? (valeurs.couleur ? hexVersCmjn(valeurs.couleur) : [0, 70, 60, 5]));
    remplirEncres(2, valeurs.cmjn2 ?? [0, 20, 80, 0]);
    formulaire.elements.degrade.checked = Boolean(valeurs.couleur2);

    actualiserApercu();
    montrerApparence(!livre);
    document.getElementById("supprimer").hidden = !livre;
    afficherChoixTags();
    fiche.showModal();
}

function lireChamps(noms) {
    return Object.fromEntries(
        noms.map(nom => [nom, formulaire.elements[nom].value])
    );
}

formulaire.addEventListener("submit", evenement => {
    evenement.preventDefault();

    const saisie = lireChamps(champsInfos);

    if (!apparence.disabled) {
        const degrade = formulaire.elements.degrade.checked;

        Object.assign(saisie, lireChamps(champsApparence), {
            cmjn: lireEncres(1),
            cmjn2: lireEncres(2),
            couleur: cmjnVersHex(lireEncres(1)),
            couleur2: degrade ? cmjnVersHex(lireEncres(2)) : ""
        });
    }

    if (livreEnCours) {
        Object.assign(livreEnCours, saisie);
    } else {
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
        etages[0].push({ id, ...saisie });
    }

    enregistrer();
    afficher();
    fiche.close();
});

apparence.addEventListener("input", actualiserApercu);
boutonApparence.onclick = () => montrerApparence(true);

document.getElementById("supprimer").onclick = () => {
    if (!confirm("Supprimer ce livre ?")) return;

    etages = etages.map(livres => livres.filter(l => l !== livreEnCours));
    enregistrer();
    afficher();
    fiche.close();
};

document.getElementById("annuler").onclick = () => fiche.close();


// ==================================================
// BOUTONS
// ==================================================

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


// ==================================================
// EXPORTER / IMPORTER
// ==================================================

document.getElementById("exporter").onclick = () => {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(
        new Blob([JSON.stringify({ etiquettes, etages })], { type: "application/json" })
    );
    lien.download = "bibliotheque.json";
    lien.click();
    URL.revokeObjectURL(lien.href);
};

document.getElementById("importer").onclick = () => fichier.click();

fichier.onchange = async () => {
    if (!fichier.files[0]) return;

    try {
        const bibli = lireBibliotheque(JSON.parse(await fichier.files[0].text()));

        if (!bibli) throw new Error("format invalide");

        if (confirm("Remplacer la bibliothèque actuelle ?")) appliquer(bibli);
    } catch (erreur) {
        console.error(erreur);
        alert("Ce fichier n'est pas une bibliothèque valide.");
    }

    fichier.value = "";
};


// ==================================================
// DÉMARRAGE
// ==================================================

async function demarrer() {
    afficher();

    try {
        const reponse = await fetch("bibliotheque.json", { cache: "no-store" });

        if (reponse.ok) {
            const texte = await reponse.text();
            const bibli = lireBibliotheque(JSON.parse(texte));

            // fichier nouveau ou modifié depuis la dernière visite ?
            if (bibli && texte !== localStorage.getItem("bibliotheque-git")) {
                const local = localStorage.getItem(CLE);
                const identique = local === JSON.stringify(bibli.etages) &&
                    (!bibli.etiquettes ||
                     JSON.stringify(bibli.etiquettes) === JSON.stringify(etiquettes));

                if (local === null || identique ||
                    confirm("La bibliothèque GitHub a changé. Remplacer celle de cet appareil ?")) {
                    appliquer(bibli);
                }

                localStorage.setItem("bibliotheque-git", texte);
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