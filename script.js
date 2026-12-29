const CLE = "bibliotheque";

const conteneur = document.getElementById("etageres");
const fiche = document.getElementById("fiche");
const formulaire = fiche.querySelector("form");
const champs = ["titre", "sens", "tome", "posTome", "couleur", "largeur", "hauteur"];

let etages = charger();
let livreEnCours = null; // null = nouveau livre


// ---------- Sauvegarde ----------

function charger() {
    const donnees = JSON.parse(localStorage.getItem(CLE));
    return Array.isArray(donnees) ? donnees : [[], [], [], []];
}

function enregistrer() {
    localStorage.setItem(CLE, JSON.stringify(etages));
}


// ---------- Affichage ----------

function couleurTexte(hex) {
    const [r, v, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * v + 0.114 * b > 150 ? "#222" : "#fff";
}

function creerLivre(livre) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "livre";
    element.dataset.id = livre.id;
    element.style.width = `${livre.largeur}px`;
    element.style.height = `${livre.hauteur}px`;
    element.style.background = livre.couleur;
    element.style.color = couleurTexte(livre.couleur);

    const titre = document.createElement("span");
    titre.className = `titre ${livre.sens}`;
    titre.textContent = livre.titre;

    const tome = document.createElement("span");
    tome.className = `tome ${livre.posTome}`;
    tome.textContent = livre.tome;

    element.append(titre, tome);
    element.addEventListener("click", () => ouvrirFiche(livre));

    return element;
}

function afficher() {
    conteneur.replaceChildren(...etages.map(livres => {
        const etage = document.createElement("div");
        etage.className = "etage";
        etage.append(...livres.map(creerLivre));

        new Sortable(etage, {
            group: "livres",
            animation: 150,
            delay: 200,              // appui long sur téléphone
            delayOnTouchOnly: true,
            onEnd: memoriserPositions
        });

        return etage;
    }));
}

function memoriserPositions() {
    const livres = new Map(etages.flat().map(l => [l.id, l]));

    etages = [...conteneur.children].map(etage =>
        [...etage.children].map(e => livres.get(e.dataset.id))
    );

    enregistrer();
}


// ---------- Fiche d'un livre ----------

function ouvrirFiche(livre) {
    livreEnCours = livre;

    const valeurs = livre ?? {
        titre: "", sens: "bas", tome: "", posTome: "bas",
        couleur: "#e84250", largeur: 32, hauteur: 170
    };

    champs.forEach(nom => formulaire.elements[nom].value = valeurs[nom]);
    document.getElementById("supprimer").hidden = !livre;
    fiche.showModal();
}

formulaire.addEventListener("submit", evenement => {
    evenement.preventDefault();

    const saisie = Object.fromEntries(
        champs.map(nom => [nom, formulaire.elements[nom].value])
    );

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

document.getElementById("supprimer").onclick = () => {
    if (!confirm("Supprimer ce livre ?")) return;

    etages = etages.map(livres => livres.filter(l => l !== livreEnCours));
    enregistrer();
    afficher();
    fiche.close();
};

document.getElementById("annuler").onclick = () => fiche.close();


// ---------- Boutons ----------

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
    enregistrer();
    afficher();
};

document.getElementById("exporter").onclick = () => {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(
        new Blob([JSON.stringify(etages)], { type: "application/json" })
    );
    lien.download = "bibliotheque.json";
    lien.click();
    URL.revokeObjectURL(lien.href);
};

const fichier = document.getElementById("fichier");

document.getElementById("importer").onclick = () => fichier.click();

fichier.onchange = async () => {
    if (!fichier.files[0]) return;

    try {
        const donnees = JSON.parse(await fichier.files[0].text());

        if (!Array.isArray(donnees) || !donnees.length || !donnees.every(Array.isArray)) {
            throw new Error("format invalide");
        }

        if (confirm("Remplacer la bibliothèque actuelle ?")) {
            etages = donnees;
            enregistrer();
            afficher();
        }
    } catch {
        alert("Ce fichier n'est pas une bibliothèque valide.");
    }

    fichier.value = "";
};

afficher();