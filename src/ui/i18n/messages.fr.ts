import type { Messages } from "./messages.en";

export const fr: Messages = {
  samples: {
    "public-sector-pension": {
      name: "Rente du secteur public",
      description:
        "Une rente à prestations déterminées, de l'épargne enregistrée, un régime immobilisé et deux dettes qui se remboursent dans un ordre différent.",
    },
    "renter-car-loan": {
      name: "Locataire célibataire avec un prêt auto",
      description:
        "Un portefeuille modeste, des cotisations régulières et un prêt auto à rembourser avant la retraite.",
    },
    "modest-income-renter": {
      name: "Locataire à revenu modeste",
      description:
        "Un petit REER et un CELI, le RPC et la SV, sans maison ni dette ; une cible frugale que le plan peut atteindre.",
    },
    "tfsa-only-saver": {
      name: "Épargnant CELI seulement",
      description:
        "Prend sa retraite à 60 ans avec un portefeuille composé uniquement d'un CELI et comble cinq ans avant le RPC et la SV.",
    },
    "saver-only": {
      name: "Épargnant seulement",
      description:
        "Un fonds indiciel imposable et un CELI non réservé à la retraite ; accumulation seulement, donc la durée de projection fixe l'horizon.",
    },
    "early-retirement-bridge": {
      name: "Pont vers la retraite anticipée",
      description:
        "Prend sa retraite à 58 ans et utilise des retraits du REER et du CELI pour combler sept ans avant le RPC et la SV.",
    },
    "debt-payoff-only": {
      name: "Remboursement de dettes seulement",
      description:
        "Aucun placement ni rente — une carte de crédit à taux élevé et un prêt auto de faible solde qui se remboursent dans un ordre différent.",
    },
    "late-starter": {
      name: "Départ tardif, épargne de rattrapage",
      description:
        "Commence au début de la cinquantaine avec un petit REER, une cotisation mensuelle élevée et aucune dette ; le plan manque de peu à la fin.",
    },
    "lira-job-change": {
      name: "CRI lors d'un changement d'emploi",
      description:
        "Une rente immobilisée d'un ancien employeur, un nouveau REER et un petit CELI ; la cible n'est pas atteinte et le rapport montre l'écart.",
    },
    "workplace-dc-pension": {
      name: "Rente CD en milieu de travail",
      description:
        "Un régime de retraite à cotisations déterminées avec cotisations en pourcentage, un plafond de l'employeur fondé sur le salaire, un petit CELI et une conversion en FRV immobilisé à la retraite.",
    },
    "quebec-qpp": {
      name: "Retraite avec le RRQ au Québec",
      description:
        "Un petit REER et CELI, le RRQ et la SV, sans maison ni dette ; l'impôt du Québec et une cible frugale que le plan peut atteindre.",
    },
    "retiring-with-mortgage": {
      name: "Retraite avec un prêt hypothécaire",
      description:
        "Un prêt hypothécaire encore en cours après la retraite, donc la cible est plus élevée jusqu'à son remboursement.",
    },
    "visa-car-mortgage": {
      name: "Carte de crédit, prêt auto et hypothèque",
      description:
        "Petite hypothèque restante, prêt auto et carte. Boule de neige rembourse l'hypothèque en premier ; basculez son paiement pour voir les autres dettes bouger.",
    },
    "already-retired": {
      name: "Déjà à la retraite",
      description:
        "Un FERR, le RPC et la SV déjà en vigueur, avec un décaissement à partir des soldes d'aujourd'hui.",
    },
    "couple-retiring-together": {
      name: "Couple prenant sa retraite ensemble",
      description:
        "Deux personnes, un cotisant à un REER de conjoint, le RPC et la SV, une rente PD, un fractionnement explicite de 50 % du revenu de pension et une transition au survivant ; résultats du ménage.",
    },
    "couple-retiring-apart": {
      name: "Couple prenant sa retraite à des moments différents",
      description:
        "Une personne prend sa retraite en premier pendant que l'autre continue de travailler et de cotiser ; les résultats du ménage commencent à la première retraite.",
    },
    "staggered-retirement-allocation": {
      name: "Passage échelonné au revenu",
      description:
        "Un couple prend sa retraite à sept ans d'intervalle ; chaque REER transfère une partie de son solde vers un mélange à rendement plus faible au début de son propre décaissement.",
    },
    "first-home-purchase": {
      name: "Premier achat de propriété",
      description:
        "Un CELIAPP et un retrait du RAP d'un REER financent une première propriété, avec un petit transfert de CELIAPP et un échéancier de remboursement du RAP sur 15 ans.",
    },
    "first-home-near-retirement": {
      name: "Premier achat près de la retraite",
      description:
        "Un premier achat tardif financé par un CELIAPP et un retrait de 60 000 $ du RAP ; les remboursements chevauchent une retraite anticipée et le plan manque de peu.",
    },
    "rdsp-disability-income": {
      name: "REEI et revenu d'invalidité",
      description:
        "Un REEI avec subventions et obligations, une prestation d'invalidité RPC/RRQ et un soutien provincial à l'invalidité qui comblent l'écart jusqu'à la retraite à 60 ans.",
    },
  },
  meta: {
    title: "Three Oceans — Guide canadien de la retraite et de l'endettement",
    description:
      "Three Oceans modélise le revenu de retraite et le remboursement de dettes au Canada dans votre navigateur. Rien n'est téléversé.",
  },
  language: {
    label: "Langue",
    english: "English",
    french: "Français",
    switchToEnglish: "Passer à l'anglais",
    switchToFrench: "Passer au français",
    changed: (language: string) => `Langue changée pour ${language}.`,
  },
  common: {
    age: (age: number) => `Âge ${Math.round(age)}`,
    cancel: "Annuler",
  },
  columns: {
    core: {
      "timeline.period": "Période",
      "timeline.year": "Année",
      "timeline.month": "Mois",
      "timeline.age": "Âge",
      "timeline.age.person2": "Âge du partenaire",
      "portfolio.balance": "Solde du portefeuille",
      "portfolio.netFlow": "Flux de trésorerie du portefeuille",
      "portfolio.growth": "Croissance du portefeuille",
      "summary.netIncome": "Revenu après impôt",
      "series.targetNet": "Revenu après impôt cible",
      "summary.totalGross": "Revenu brut total",
      "summary.tax": "Impôt estimé",
      "summary.portfolioWithdrawal": "Retrait du portefeuille",
      "summary.totalEndBalance": "Portefeuille restant",
      "gov.cpp": "RPC/RRQ",
      "gov.oas": "SV",
      "gov.cppDisability": "Invalidité RPC/RRQ",
      "gov.provincialSupport": "Soutien provincial à l'invalidité",
      "gov.gis": "SRG",
      "gov.total": "Prestations gouvernementales",
      "person.1.cpp": "Votre RPC/RRQ",
      "person.1.oas": "Votre SV",
      "person.1.tax": "Votre impôt",
      "person.1.netIncome": "Votre revenu après impôt",
      "person.2.cpp": "RPC/RRQ du partenaire",
      "person.2.oas": "SV du partenaire",
      "person.2.tax": "Impôt du partenaire",
      "person.2.netIncome": "Revenu après impôt du partenaire",
      "series.government": "Prestations gouvernementales",
      "series.dbPension": "Rente PD",
      "series.lifDraw": "Retrait FRV",
      "series.rrifDraw": "Retrait FERR",
      "series.rrspDraw": "Retrait REER",
      "series.rdspDraw": "Retrait REEI",
      "series.unlockedLiraDraw": "Retrait du CRI débloqué",
      "series.tfsaDraw": "Retrait CELI",
      "series.totalGross": "Brut total",
      "series.tax": "Impôt",
      "series.netIncome": "Revenu net",
      "series.totalEndBalance": "Solde de fin total",
      "series.lifEndBalance": "Solde de fin du FRV",
      "series.rrifEndBalance": "Solde de fin du FERR",
      "series.rrspEndBalance": "Solde de fin du REER",
      "series.rdspEndBalance": "Solde de fin du REEI",
      "series.unlockedLiraEndBalance": "Solde de fin du CRI débloqué",
      "series.tfsaEndBalance": "Solde de fin du CELI",
      "pension.lifetime": "Rente PD viagère",
      "pension.bridge": "Raccordement PD",
      "pension.total": "Rente PD totale",
      "debt.total.remainingDebt": "Dette restante",
      "debt.total.cumulativeInterest": "Intérêts cumulés sur la dette",
      "debt.total.payment": "Paiement de la dette",
      "debt.total.principal": "Capital de la dette",
      "debt.total.interest": "Intérêts de la dette",
      "debtBaseline.total.remainingDebt": "Dette restante aux minimums seulement",
      "debtBaseline.total.payment": "Paiement aux minimums seulement",
      "debtBaseline.total.principal": "Capital aux minimums seulement",
      "debtBaseline.total.interest": "Intérêts aux minimums seulement",
      "debtBaseline.total.cumulativeInterest":
        "Intérêts cumulés aux minimums seulement",
    },
    accountField: {
      balance: "solde",
      netFlow: "flux de trésorerie",
      growth: "croissance",
    },
    accountDrawField: {
      startBalance: "Solde de départ",
      craMinRate: "Minimum de l'ARC (%)",
      craMin: "Minimum de l'ARC",
      ldapMinRate: "Minimum de la PVID (%)",
      ldapMin: "Minimum de la PVID",
      ldapMaxRate: "Maximum de la PVID (%)",
      ldapMax: "Maximum de la PVID",
      lifMaxRate: "Maximum du FRV (%)",
      minDraw: "Retrait minimal",
      maxDraw: "Maximum du FRV",
      extraDraw: "Retrait supplémentaire",
      overflowDraw: "Retrait excédentaire",
      endBalance: "Solde de fin",
      withdrawal: "Retrait du CELI",
    },
    loanField: {
      paid: "payé",
      principal: "capital",
      interest: "intérêts",
      endBalance: "solde de fin",
    },
    loanBaselineField: {
      paid: "payé aux minimums seulement",
      principal: "capital aux minimums seulement",
      interest: "intérêts aux minimums seulement",
      endBalance: "solde aux minimums seulement",
    },
    group: {
      timeline: "Chronologie",
      summary: "Sommaire",
      preRetirement: "Préretraite",
      government: "Gouvernement",
      people: "Vous et votre partenaire",
      dbPension: "Rente PD",
      chartSeries: "Séries du graphique",
      debt: "Dette",
      debtBaseline: "Dette aux minimums seulement",
    },
  },
  shell: {
    skipLinks: "Liens d'évitement",
    skipToContent: "Passer au contenu",
    brandLabel:
      "Three Oceans — Guide canadien de la retraite et de l'endettement",
    brandTagline: "Guide canadien de la retraite et de l'endettement",
    more: "Plus",
  },
  nav: {
    planViews: "Vues du plan",
    plans: "Plans",
    samples: "Exemples",
    fixOutstanding: "Corrigez les champs en attente",
    yourSavedPlan: "Votre plan enregistré",
    autosavedBrowser: "Enregistré automatiquement dans ce navigateur",
    sampleScenarios: "Scénarios d'exemple",
    debtPayoff: "remboursement de dettes",
    retirementAt: (age: number) => `retraite à ${age} ans`,
    browseAll: "Parcourir tous les exemples",
    browseMeta:
      "Comparez des points de départ et reprenez un brouillon enregistré",
    newPlan: "Nouveau plan",
    newPlanMeta: "Commencez avec votre date de naissance et votre province",
    backToResults: "Retour aux résultats",
  },
  files: {
    downloadJson: "Télécharger le JSON",
    importJson: "Importer un JSON",
    importAria: "Importer un fichier JSON de Three Oceans",
  },
  firstRun: {
    intro:
      "Première visite? Three Oceans est un modèle canadien de retraite et de dettes; tout s'exécute dans votre navigateur.",
    dismiss: "Fermer",
    dismissAria: "Fermer l'introduction",
  },
  about: {
    title: "Ce que Three Oceans fait — et ne fait pas",
    summary:
      "Un modèle canadien de retraite et de remboursement de dettes qui s'exécute dans votre navigateur. Modélisation pédagogique, et non un conseil financier, fiscal ou juridique.",
    intro: [
      "Three Oceans est un modèle canadien de retraite et de remboursement de dettes pour une ou deux personnes.",
      "Il calcule dans votre navigateur, ne stocke rien sur un serveur et n'effectue aucune requête réseau.",
      "Ce dialogue décrit ce que le modèle couvre, ce qu'il laisse de côté et ce que signifient les mots à l'écran des résultats.",
    ],
    modelsHeading: "Ce que le modèle couvre",
    models: [
      "Accumulation : composition mensuelle, cotisations de l'employé et de l'employeur pour une rente CD en dollars ou en pourcentage du salaire, plafond annuel de l'employeur, base de cotisation après impôt du REEI avec subventions et obligations saisies par l'utilisateur jusqu'à 49 ans, montants datés et transferts, et soldes d'ouverture.",
      "Revenu de retraite : REER/FERR, CRI/FRV, conversion d'une rente CD, minimums et plafonds PVID du REEI dès 60 ans, intention de retraite du CELI, rentes PD, ajustements selon l'âge de début du RPC/RRQ et de la SV, invalidité RPC/RRQ jusqu'à 64 ans, soutien provincial à l'invalidité, hausse de la SV à 75 ans et récupération, minimums et maximums du FERR et du FRV, et attribution du REER de conjoint lorsqu'un cotisant est nommé.",
      "Dépenses et dettes : cible après impôt indexée, paiements de dette tant qu'il en reste, dépenses ponctuelles de retraite, remboursements du RAP, remboursement avalanche ou boule de neige, sommes forfaitaires et réaffectation après le remboursement.",
      "Achats de résidence : retraits RAP et CELIAPP, transferts directs, échéancier de remboursement du RAP et échéance de participation du CELIAPP.",
      "Impôt et capacité : impôt fédéral et provincial/territorial de 2026, crédit fédéral en raison de l'âge, déclarations pour deux personnes, fractionnement du revenu de pension, mesures distinctes du revenu imposable, de la récupération de la SV et du SRG, SRG et transition au survivant lorsqu'un partenaire est ajouté, surtaxe et prime de santé de l'Ontario, récupération de la SV, revenu durable, solutions de cotisations et de rendement, et années de manque.",
    ],
    scopeHeading: "Ce que le modèle ne fait pas",
    scope: [
      "L'attribution du REER de conjoint est modélisée pour un REER avec un cotisant nommé : les retraits sont déclarés sur la déclaration du cotisant lorsque celui-ci a cotisé l'année du retrait ou l'une des deux années précédentes, jusqu'à concurrence de ces cotisations. Les cotisations antérieures au début du plan et les cotisations mensuelles, datées ou de réaffectation après le début du plan du rentier ne sont pas enregistrées ; les remboursements du RAP continuent selon leur échéancier. Les comptes conjoints, l'attribution générale du revenu et la planification successorale ne sont pas modélisés. Ajoutez un partenaire pour calculer un plan pour deux personnes.",
      "Le décaissement couvre les comptes de retraite enregistrés, les REEI, les CELI marqués pour la retraite, les rentes CD, les rentes PD, l'invalidité RPC/RRQ et le soutien provincial à l'invalidité saisi par l'utilisateur. Les comptes non enregistrés ne servent qu'à la projection ; les gains en capital, les dividendes et l'ordre des intérêts sont hors du modèle.",
      "Les subventions et obligations REEI sont des affirmations de l'utilisateur. L'admissibilité, les tests de revenu, les formules de jumelage et les plafonds viagers ne sont pas appliqués, mais des subventions projetées de plus de 70 000 $ ou des obligations de plus de 20 000 $ produisent des avertissements. Les règles de retenue avant 60 ans et de PVID, la récupération des subventions et obligations, le versement à la succession, l'impôt successoral et le roulement du REEI au survivant ne sont pas modélisés.",
      "L'admissibilité à l'invalidité RPC/RRQ, l'adjudication médicale, les prestations pour enfants et les paiements rétroactifs ne sont pas modélisés. La retraite RPC/RRQ ne peut pas commencer avant 65 ans en présence d'une invalidité RPC/RRQ ; un âge de début antérieur est signalé et traité comme 65 ans.",
      "Le soutien provincial à l'invalidité est neutre quant à la province et saisi par l'utilisateur. L'admissibilité aux programmes, les tests de revenu et d'actifs, les formules de prestation et les paiements rétroactifs ne sont pas modélisés.",
      "Les achats de résidence ont lieu avant le décaissement seulement. La résidence n'est pas un actif : le solde du portefeuille baisse à l'achat et exclut la résidence et l'hypothèque.",
      "L'admissibilité au RAP et au CELIAPP, les droits de participation, les droits de cotisation, le statut de premier acheteur et les plafonds légaux sont des affirmations de l'utilisateur. L'application ne les vérifie pas.",
      "Les retraits CELIAPP non admissibles, les montants CELIAPP excédentaires, l'impôt mensuel de 1 %, les remboursements anticipés du RAP et les échéanciers annuels personnalisés du RAP ne sont pas modélisés. La règle du RAP à 71 ans utilise seulement l'option d'étalement sur les années restantes.",
      "Une rente CD se convertit au début du décaissement. Les cotisations de l'employé et de l'employeur peuvent être en dollars ou en pourcentage du salaire, avec un plafond annuel facultatif de l'employeur. Les soldes CD immobilisés utilisent la juridiction du FRV et le pourcentage de déblocage du CRI ; les soldes CD non immobilisés suivent le traitement REER jusqu'à l'âge de conversion du REER. Les transferts directs d'une rente CD vers un FERR, l'achat de rentes, les droits de cotisation, le facteur d'équivalence, l'acquisition des droits, la croissance du salaire, les formules de contrepartie de l'employeur et les conversions par compte ne sont pas modélisés.",
      "Le déblocage d'un CRI et d'une rente CD immobilisée est modélisé comme un transfert REER à impôt différé. Les voies de déblocage en espèces, pour petit solde, pour difficulté financière et pour espérance de vie réduite ne sont pas modélisées.",
      "L'année de conversion est une année civile complète ; les maximums de FRV de la première année ne sont pas proratisés pour une conversion en cours d'année. Les barèmes de maximums de FRV et les facteurs de l'ARC utilisent des tables fixes ; vérifiez-les auprès de la juridiction applicable.",
      "Les autres suppléments provinciaux, les crédits provinciaux en raison de l'âge, le crédit pour revenu de pension et les réductions provinciales pour faible revenu ne sont pas modélisés. Le SRG utilise une seule réduction linéaire ; la phase de supplément distincte, l'exonération de revenu d'emploi, l'Allocation et le test fondé sur le revenu de l'année précédente ne sont pas modélisés. Les seuils de la prime de santé de l'Ontario sont nominaux et ne sont pas indexés.",
      "Les rendements et l'inflation sont des hypothèses fixes : un rendement annuel nominal par compte et un taux d'inflation. Il n'y a ni volatilité des marchés, ni risque de séquence des rendements, ni frais de compte, ni taux variable, ni nouvel emprunt, ni changement des paiements minimums.",
      "Le rapport de capacité est déterministe et fondé sur des hypothèses. Il ne nomme aucun produit, fournisseur ni répartition de véhicules, et ne constitue pas un conseil financier, fiscal ou juridique.",
    ],
    glossaryHeading: "Les mots à l'écran des résultats",
    glossary: [
      {
        term: "REER / FERR",
        definition:
          "Un régime enregistré d'épargne-retraite, et le fonds enregistré de revenu de retraite qu'il peut devenir. Les retraits d'un FERR sont assujettis à un minimum annuel de l'ARC, et les soldes REER se convertissent à l'âge de conversion du REER.",
      },
      {
        term: "REER de conjoint / cotisant",
        definition:
          "Un REER dont le cotisant est l'autre partenaire. Les retraits sont déclarés sur la déclaration du cotisant lorsque celui-ci a cotisé l'année du retrait ou l'une des deux années précédentes, jusqu'à concurrence de ces cotisations. Le reste demeure au titulaire. Choisissez Même que le titulaire pour un REER personnel ; séparez les cotisations mixtes en deux comptes.",
      },
      {
        term: "CRI / FRV",
        definition:
          "Un compte de retraite immobilisé, et le fonds de revenu viager qu'il peut devenir. Les retraits d'un FRV sont assujettis à des minimums annuels et à des maximums établis par la juridiction. La part débloquée à la conversion suit le traitement REER.",
      },
      {
        term: "Rente CD",
        definition:
          "Un régime de retraite à cotisations déterminées. Les cotisations de l'employé et de l'employeur s'accumulent ; au début du décaissement, le solde se convertit en FRV ou en REER non immobilisé.",
      },
      {
        term: "Rente PD",
        definition:
          "Une rente à prestations déterminées qui verse une prestation annuelle fixe, avec pont facultatif jusqu'à 65 ans et indexation au IPC.",
      },
      {
        term: "CELI",
        definition:
          "Un compte d'épargne libre d'impôt. Les cotisations et les retraits ne sont pas un revenu imposable ; l'indicateur d'intention de retraite détermine si le compte entre dans le décaissement.",
      },
      {
        term: "CELIAPP",
        definition:
          "Un compte d'épargne libre d'impôt pour l'achat d'une première propriété. Un retrait admissible est libre d'impôt ; le compte ne sert qu'à la projection et doit être transféré ou retiré avant le décaissement. L'application utilise le mois d'ouverture saisi pour l'échéance de 15 ans, mais ne calcule pas les droits de participation.",
      },
      {
        term: "Non enregistré",
        definition:
          "Un compte imposable. Il est projeté avant la retraite, mais ne fait pas partie du décaissement, et ses gains en capital, dividendes et intérêts ne sont pas imposés.",
      },
      {
        term: "REEI",
        definition:
          "Régime enregistré d'épargne-invalidité. Les cotisations après impôt cessent après l'année de vos 59 ans ; les retraits commencent à 60 ans avec le minimum PVID et un maximum prudent de 10 %. Les retraits sont répartis au prorata entre montants imposables et non imposables selon la base de cotisation suivie, sont exclus du test de récupération de la SV et du SRG, et le compte ne roule pas au survivant.",
      },
      {
        term: "Invalidité RPC/RRQ",
        definition:
          "Prestation imposable facultative d'un âge de début personnel jusqu'à 64 ans, indexée avec le plan. Elle entre dans l'impôt, la récupération de la SV et le revenu aux fins du SRG. En sa présence, la retraite RPC/RRQ ne peut pas commencer avant 65 ans.",
      },
      {
        term: "Soutien provincial à l'invalidité",
        definition:
          "Revenu d'invalidité non imposable, neutre quant à la province et saisi par l'utilisateur sur une plage d'âges avec indexation facultative. Il compte dans le revenu net et l'assiette de récupération de la SV, est exclu du revenu imposable et du test de revenu du SRG, et ne vérifie ni l'admissibilité, ni le revenu, ni les actifs.",
      },
      {
        term: "RAP",
        definition:
          "Le Régime d'accession à la propriété. Un retrait REER pour une première propriété, remboursé sur 15 ans ; un remboursement manqué devient un revenu imposable.",
      },
      {
        term: "Retrait admissible",
        definition:
          "Un retrait CELIAPP qui respecte les conditions d'achat d'une première propriété. L'application traite le retrait saisi comme admissible ; elle ne vérifie pas l'admissibilité.",
      },
      {
        term: "Remboursement et manque imposable",
        definition:
          "Le remboursement du RAP, et la partie du minimum exigé qui n'est pas remboursée et qui s'ajoute au revenu imposable.",
      },
      {
        term: "Décaissement",
        definition:
          "Les années de retraite pendant lesquelles le plan puise dans le portefeuille et le revenu de pension.",
      },
      {
        term: "Transition au survivant",
        definition:
          "L'année suivant l'âge de fin de plan le plus rapproché, lorsque le plan continue pour le partenaire survivant. Les soldes enregistrés et le CELI sont transférés sauf le REEI, le RPC/SV, l'invalidité RPC/RRQ, le soutien provincial et la rente PD viagère de la personne décédée cessent, les prestations de survivant commencent et les dépenses passent au pourcentage du survivant.",
      },
      {
        term: "Projection",
        definition:
          "La trajectoire de croissance avant la retraite, avant le début du décaissement.",
      },
      {
        term: "Cible après impôt",
        definition:
          "La cible de dépenses annuelles après impôt sur le revenu. Elle est indexée à l'inflation et comparée au revenu après impôt projeté dans chaque année de décaissement, avec les paiements de dette et les dépenses ponctuelles qui s'appliquent.",
      },
      {
        term: "Revenu durable",
        definition:
          "La plus grande cible après impôt constante et continue, en dollars d'aujourd'hui, que le plan peut soutenir jusqu'à la fin du plan.",
      },
      {
        term: "Manque",
        definition:
          "Une année de décaissement dont le revenu après impôt projeté est inférieur à la cible. Le rapport indique l'année, l'âge et l'écart en dollars d'aujourd'hui.",
      },
      {
        term: "Dépense ponctuelle",
        definition:
          "Un coût de retraite daté, saisi en dollars d'aujourd'hui. Il est indexé dans la cible de l'année de décaissement qui le contient et ne constitue pas une dépense continue.",
      },
      {
        term: "RPC / RRQ",
        definition:
          "Le Régime de pensions du Canada ou le Régime de rentes du Québec. La base saisie à 65 ans est ajustée selon l'âge de début choisi et indexée.",
      },
      {
        term: "SV",
        definition:
          "La Sécurité de la vieillesse. La base saisie à 65 ans est ajustée selon l'âge de début choisi, indexée, augmentée à 75 ans et réduite par la récupération.",
      },
      {
        term: "SRG",
        definition:
          "Une prestation fédérale non imposable pour les personnes âgées à faible revenu qui reçoivent la SV. Modélisée aux taux pour une personne, pour un couple dont les deux reçoivent la SV et pour un couple dont une seule personne la reçoit, selon le revenu de l'année courante avant la SV et le SRG ; les retraits CELI, les retraits REEI et le soutien provincial à l'invalidité ne comptent pas, tandis que l'invalidité RPC/RRQ compte.",
      },
      {
        term: "Récupération de la SV",
        definition:
          "L'impôt de récupération de la SV : 15 % du revenu de retraite mondial net au-dessus du seuil annuel indexé, plafonné à la SV reçue. La base comprend le soutien provincial à l'invalidité et exclut les retraits REEI et le SRG.",
      },
      {
        term: "Solde du portefeuille",
        definition:
          "Le solde de placement projeté affiché dans le graphique d'ensemble. La dette et la résidence sont suivies séparément et ne sont pas soustraites.",
      },
      {
        term: "Stratégie de remboursement",
        definition:
          "Avalanche rembourse le taux le plus élevé d'abord ; boule de neige rembourse le plus petit solde d'abord. Un supplément mensuel s'ajoute aux paiements minimums.",
      },
      {
        term: "Somme forfaitaire, paiements après remboursement et réaffectation",
        definition:
          "Une somme forfaitaire est un paiement de dette daté et supplémentaire. Le paiement d'un prêt remboursé peut aller aux prêts restants ou quitter le total mensuel ; la réaffectation envoie ce qui reste aux placements une fois les dettes remboursées.",
      },
      {
        term: "Dollars d'aujourd'hui et indexation",
        definition:
          "Les montants indexés sont ajustés selon l'hypothèse d'inflation afin d'être comparables aux dépenses d'aujourd'hui ; les soldes projetés et les chiffres des tableaux restent nominaux. L'indexation s'applique aux barèmes d'impôt, aux prestations, à la cible et au seuil de récupération de la SV.",
      },
      {
        term: "Rendement nominal",
        definition:
          "Le rendement annuel du placement avant l'inflation. Le modèle le compose mensuellement et indexe séparément les cibles et les prestations.",
      },
    ],
    closeAria: "Fermer la portée du modèle",
  },
  planStatus: {
    notAutosaved: "Pas encore enregistré automatiquement.",
    saving: "Enregistrement dans ce navigateur…",
    autosaved: (at: string) => `Enregistré automatiquement dans ce navigateur ${at}`,
    lastSaved: (at: string) => `Dernier enregistrement dans un fichier ${at}`,
    loaded: (at: string) => `Chargé depuis un fichier ${at}`,
    notSaved: "Pas encore enregistré dans un fichier.",
    durableSave:
      "Le fichier est la sauvegarde durable; le stockage du navigateur n'est qu'un espace temporaire.",
    next: "Suivant :",
    fieldNeedsAttention: "Ce champ demande votre attention",
    fieldsNeedAttention: (count: number) =>
      `${count} champs demandent votre attention`,
    beforeExport: "avant de pouvoir exporter ce plan.",
    downloadCopy: "Télécharger une copie",
  },
  footer: {
    disclaimer:
      "Modélisation à des fins pédagogiques seulement. Ne constitue pas un conseil financier, fiscal ou juridique.",
    readDisclaimer: "Lire l'avis complet",
    model: "Ce que le modèle fait",
    legalNav: "Mentions légales",
    license: "Licence",
    notice: "Avis",
    thirdParty: "Avis de tiers",
    source: "Code source",
    legalNote:
      "Les pages juridiques sont disponibles en anglais seulement.",
    meta: (version: string, engine: string) =>
      `Three Oceans v${version} · moteur ${engine} · © 2026 David Peacock et Melanie Burns · GPL-3.0-only`,
    printSource: (url: string) => `Code source : ${url}`,
  },
  app: {
    debtOnlyTitle: "Votre plan de remboursement de dettes",
    retirementTitle: "Votre plan de retraite",
    samplePlan: "Plan exemple",
    savedPlan: "Plan enregistré",
    makeItYours: "Personnalisez-le",
    startFromScratch: "Partir de zéro",
    editPlan: "Modifier le plan",
    printReport: "Imprimer le rapport",
    customizeSample: "Personnaliser cet exemple",
    customizeExportHint:
      "Personnalisez cet exemple avant de le télécharger.",
    dismiss: "Fermer",
    andMore: (count: number) => `Et ${count} de plus.`,
    description: {
      accounts: (count: number) =>
        `${count} ${count === 1 ? "compte" : "comptes"}`,
      loans: (count: number) => `${count} ${count === 1 ? "prêt" : "prêts"}`,
    },
  },
  notices: {
    replaceTitle: "Remplacer votre plan actuel?",
    replaceSample: (name: string) =>
      `Cette action remplacera votre plan enregistré par une copie de « ${name} ».`,
    replaceStrategy: (name: string, strategy: string) =>
      `Passer cet exemple à ${strategy} remplacera votre plan enregistré par une copie de « ${name} ».`,
    replaceBlank:
      "Cette action remplacera votre plan enregistré par un plan vide.",
    replaceImport:
      "Cette action remplacera votre plan enregistré par le plan importé.",
    replaceAction: "Remplacer mon plan",
    replaceCancel: "Garder mon plan",
    sampleCopiedTitle: "Exemple copié dans votre plan",
    sampleCopied: (name: string) =>
      `Vous travaillez maintenant avec une copie de « ${name} ». Modifiez les champs ou téléchargez le JSON quand vous êtes prêt.`,
    emptyStartedTitle: "Plan vide créé",
    emptyStarted:
      "Commencez par votre date de naissance et votre province. Ajoutez des comptes, des dettes, des rentes et des événements seulement s'ils s'appliquent.",
    discardTitle: "Supprimer le brouillon enregistré?",
    discardDescription:
      "Cette action retire le brouillon enregistré de ce navigateur. Un fichier JSON téléchargé n'est pas touché.",
    discardAction: "Supprimer le brouillon",
    discardCancel: "Garder le brouillon",
    discardedTitle: "Brouillon enregistré supprimé",
    discarded: "Ce navigateur ne contient plus de brouillon enregistré.",
    tooLargeTitle: "Ce fichier est trop volumineux",
    tooLarge:
      "Les fichiers de scénario de Three Oceans sont de petits documents JSON. Vérifiez que vous avez choisi le bon fichier.",
    unreadableTitle: "Le fichier n'a pas pu être lu",
    unreadable:
      "Essayez de choisir le fichier de nouveau ou téléchargez une nouvelle copie.",
    invalidJsonTitle: "Ce fichier n'est pas un JSON valide",
    migrationTitle: "Ce scénario n'a pas pu être importé",
    fieldsAttentionTitle: "Ce scénario contient des champs à corriger",
    invalidJson:
      "Choisissez un fichier JSON exporté de Three Oceans. Votre plan actuel n'a pas été modifié.",
    migrationMessage: (message: string) =>
      `${message} Votre plan actuel n'a pas été modifié.`,
    fieldsAttention:
      "Le fichier n'a pas été importé. Corrigez les champs nommés et réessayez. Votre plan actuel n'a pas été modifié.",
    importedTitle: "Plan importé",
    importedWarnings: (count: number) =>
      `Le fichier a été chargé. ${count} ${
        count === 1 ? "avertissement est" : "avertissements sont"
      } affiché${count === 1 ? "" : "s"} dans le formulaire du plan.`,
    importedReady: "Le fichier a été chargé et est prêt à être modifié.",
    exportNotReadyTitle: "Ce plan n'est pas prêt à être exporté",
    exportNotReady:
      "Personnalisez un exemple ou corrigez les champs indiqués dans le formulaire avant de télécharger le fichier JSON.",
    downloadFailedTitle: "Le téléchargement n'a pas pu être créé",
    downloadFailed:
      "Ce navigateur a bloqué le téléchargement. Réessayez ou utilisez un autre navigateur.",
    corruptTitle: "Le brouillon enregistré n'a pas pu être lu",
    autosaveUnavailableTitle: "L'enregistrement automatique est indisponible",
    discardSavedDraft: "Supprimer le brouillon enregistré",
  },
  gallery: {
    skipStart: "Passer aux options de départ",
    exportHint:
      "Commencez ou reprenez un plan avant de télécharger un fichier.",
    eyebrow: "Three Oceans",
    title: "Commencez avec un plan, pas une page blanche.",
    lede:
      "Bâtissez un plan de retraite et de remboursement de dettes au Canada dans votre navigateur. Choisissez un exemple à explorer, reprenez un brouillon enregistré ou partez de zéro. Rien n'est téléversé.",
    startFromScratch: "Partir de zéro",
    browseSamples: "Parcourir les exemples",
    sampleScenarios: "Scénarios d'exemple",
    tryStartingPoint: "Essayez un point de départ",
    samplesIntro:
      "Ce sont des exemples synthétiques. L'exemple pour un couple utilise deux personnes ; les autres sont pour une seule personne. Ils montrent différents mélanges d'épargne enregistrée, de dettes, de rentes et de régimes immobilisés. Un nouveau plan commence avec les maximums de 2026 pour le RPC/RRQ et la SV ; les exemples utilisent des montants explicites.",
    fromScratch: "À partir de zéro",
    buildYourOwn: "Bâtissez votre propre plan",
    emptyIntro:
      "Commencez avec un plan vide et ajoutez seulement les éléments qui s'appliquent à vous. Le formulaire demandera votre date de naissance et votre province avant de pouvoir projeter quoi que ce soit.",
    startEmpty: "Créer un plan vide",
    backToSamples: "Retour aux exemples",
    preview: "Aperçu de cet exemple",
    autosave: "Enregistrement automatique",
    continueSaved: "Reprendre votre plan enregistré",
    continuePlanning: "Continuer la planification",
    discardSaved: "Supprimer le brouillon enregistré",
    savedInBrowser: (at: string) => `Enregistré dans ce navigateur ${at}`,
    savedPlan: (province: string, age: number, accounts: string) =>
      `${province} · plan jusqu'à ${age} ans · ${accounts}`,
    draftErrors: (count: number) =>
      `Le brouillon enregistré contient ${count} ${
        count === 1 ? "champ" : "champs"
      } à corriger.`,
    accounts: (count: number) =>
      `${count} ${count === 1 ? "compte" : "comptes"}`,
    debts: (count: number) => `${count} ${count === 1 ? "dette" : "dettes"}`,
    pensions: (count: number) =>
      `${count} ${count === 1 ? "rente PD" : "rentes PD"}`,
    homePurchases: (count: number) =>
      `${count} ${count === 1 ? "achat de propriété" : "achats de propriété"}`,
    noAccounts: "Aucun compte pour l'instant",
    debtPayoffFocus: "axé sur le remboursement de dettes",
    projectionOnly: "accumulation seulement",
    retirementAt: (age: number) => `retraite à ${age} ans`,
    topUp: (amount: string) => `${amount}/mois de versement supplémentaire`,
    birth: (month: string) => `naissance en ${month}`,
  },
  results: {
    skipToSummary: "Passer au sommaire du plan",
    datedFlowWarningsTitle: "Montants datés hors du modèle",
    datedFlowWarningsIntro:
      "Ces montants sont enregistrés mais non appliqués, car leurs dates tombent hors de la période lue par le modèle.",
    nav: {
      overview: "Aperçu",
      timeline: "Chronologie",
      retirement: "Retraite",
      debt: "Dette",
      home: "Achats de propriété",
      assumptions: "Hypothèses",
    },
    resultSections: "Sections des résultats",
    printBrand:
      "Three Oceans · Guide canadien de la retraite et de l'endettement",
    sampleNote: "Plan exemple — chiffres synthétiques, pas votre plan.",
    printSample: "Plan exemple — chiffres synthétiques, pas votre plan.",
    debtPayoff: "Remboursement de dettes",
    debtPayoffOnly: "Remboursement de dettes seulement",
    planToAge: (age: number) => `Plan jusqu'à ${age} ans`,
    retiredAt: (age: number) => `Retraite à ${age} ans`,
    retirementAt: (age: number) => `Retraite à ${age} ans`,
    modeledFromAge: (age: number) => `modélisé à partir de ${age} ans`,
    printMeta: (parts: readonly string[]) => parts.join(" · "),
    prepared: (date: string) => `Préparé le ${date}`,
    today: (date: string) => `${date} aujourd'hui`,
    privacy:
      "Tout est calculé dans votre navigateur; rien n'est téléversé.",
    emptyTitle: "Rien à projeter pour l'instant",
    emptyBody:
      "Ajoutez un compte ou une rente à prestations déterminées pour voir une chronologie. Retournez à l'éditeur du plan pour ajouter les éléments manquants.",
    overview: {
      eyebrow: "Aperçu",
      title: "Tout le plan, en une ligne",
      description:
        "La valeur nette d'aujourd'hui jusqu'au décaissement à la retraite, avec les moments qui changent la forme du plan.",
    },
    timeline: {
      eyebrow: "Chronologie",
      title: "Chaque période, de bout en bout",
      description:
        "Mensuelle avant la retraite, annuelle pendant le décaissement. Les soldes restants continuent de croître pendant le décaissement. Seules les parties du plan qui s'appliquent sont affichées.",
      accumulationCaption: "Préretraite annuelle — position de décembre",
      accumulationAria: "Chronologie annuelle de préretraite",
      monthlySummary: "Détail mensuel",
      months: (count: number) => `${count} mois`,
      monthlyCaption: "Détail mensuel de préretraite",
      monthlyAria: "Chronologie mensuelle de préretraite",
      retirementBegins: "La retraite commence",
      shortfallLegend:
        "Les années surlignées sont sous la cible après impôt.",
      oneOffLegend: "Dépenses ponctuelles.",
      drawdownCaption: "Décaissement annuel à la retraite",
      drawdownAria: "Chronologie annuelle du décaissement à la retraite",
    },
    retirement: {
      eyebrow: "Retraite",
      title: "À l'intérieur du décaissement",
      description:
        "D'où vient le revenu, ce que l'impôt prélève et comment le portefeuille est dépensé.",
    },
    retirementAllocation: {
      title: "Répartition au décaissement",
      line: (
        name: string,
        year: string,
        moved: string,
        remaining: string,
        blended: string,
      ) =>
        `${name} · À partir de ${year} : ${moved} / ${remaining} ; rendement mixte ${blended}.`,
      atReturn: (share: string, annualReturn: string) =>
        `${share} à ${annualReturn}`,
    },
    home: {
      eyebrow: "Achats de propriété",
      title: "Régime d'accession à la propriété et CELIAPP",
      description:
        "Les montants saisis, l'échéancier de remboursement du RAP et l'échéance de participation du CELIAPP. L'admissibilité et les droits de cotisation ne sont pas vérifiés.",
      hbpTitle: "Régime d'accession à la propriété",
      fhsaTitle: "Compte d'épargne libre d'impôt pour l'achat d'une première propriété",
      transfersTitle: "Transferts",
      participation: (index: number) => `Participation ${index}`,
      from: "Provenance",
      repaidTo: "Remboursé à",
      withdrawn: "Retiré",
      repaymentStart: "Début du remboursement",
      mode: "Remboursement",
      year: "Année",
      required: "Requis",
      designated: "Remboursement",
      shortfall: "Manque imposable",
      balance: "Solde",
      total: "Total",
      hbpEnding: "Solde RAP à la fin",
      shortfallNote:
        "Un manque est ajouté au revenu imposable de cette année.",
      fhsaWithdrawn: "Retraits admissibles",
      fhsaDeadline: "Fin de la période de participation",
      fhsaDeadlineReason: {
        "first-withdrawal":
          "l'année suivant le premier retrait admissible",
        "fifteen-years": "15 ans après l'ouverture du premier CELIAPP",
        "age-71": "l'année de vos 71 ans",
      },
      fhsaRemaining: "Solde CELIAPP restant",
      noFhsa: "Aucun retrait ni transfert de CELIAPP.",
      showDetails: "Afficher les détails",
      hideDetails: "Masquer les détails",
      detailToggleAria: (open: boolean, label: string) =>
        `${open ? "Masquer" : "Afficher"} les détails pour ${label}`,
      detailAria: (label: string) => `Détails pour ${label}`,
      detailIntro: (label: string) => `Détail supplémentaire pour ${label}.`,
      duringDrawdown: "Pendant le décaissement",
      overlapsDrawdown: "Chevauchement avec le décaissement",
      overlapsDrawdownRange: (first: number, last: number) =>
        `${first}–${last}`,
      transferDate: "Date",
      transferFrom: "De",
      transferTo: "Vers",
      transferAmount: "Montant",
      transferTreatment: "Traitement",
      treatment: {
        fhsaToRrsp: "CELIAPP vers REER/FERR, libre d'impôt",
        rrspToFhsa: "REER vers CELIAPP, libre d'impôt; non déductible",
        fhsaToFhsa: "CELIAPP vers CELIAPP, libre d'impôt",
        other: "Non modélisé",
      },
      problemsTitle: "Notes sur les achats de propriété",
      eligibilityNote:
        "L'application ne vérifie pas le statut de premier acheteur, la séparation, la résidence, une participation antérieure au RAP ni le caractère admissible d'un retrait CELIAPP.",
      roomNote:
        "L'application ne calcule pas les droits de participation CELIAPP ni les droits de déduction REER. Les transferts doivent respecter vos propres droits.",
      limitsNote: (hbp: string, annual: string, lifetime: string) =>
        `À titre indicatif : le maximum du RAP est de ${hbp} par participation; le plafond annuel du CELIAPP est de ${annual} et le plafond à vie de ${lifetime}.`,
    },
    assumptions: {
      eyebrow: "Hypothèses",
      title: "Sur quoi repose cette projection",
      description:
        "L'année d'imposition, la version des règles, les versions des tables et le moteur qui ont produit ces chiffres. Une mise à jour de l'année d'imposition est une livraison de données, pas un changement de modèle.",
      province: "Province",
      taxYear: "Année d'imposition",
      taxRules: "Règles d'imposition",
      craMinimums: "Minimums de l'ARC",
      oasClawback: "Récupération de la SV",
      gis: "SRG",
      engine: "Moteur",
      schema: "Schéma",
      today: "Aujourd'hui",
      updated: "Scénario mis à jour",
    },
    coverAria: "Le plan en un coup d'œil",
  },
  form: {
    skipToForm: "Passer au formulaire du plan",
    exportHint:
      "Corrigez les erreurs de validation avant de télécharger le plan.",
    viewResults: "Voir les résultats",
    eyebrow: "Créateur de plan",
    title: "Bâtissez votre plan",
    lede:
      "Entrez seulement les parties de votre plan qui s'appliquent à vous. Les champs sont validés lorsque vous les quittez; les avertissements signalent les hypothèses à revoir.",
    today: (date: string) => `${date} aujourd'hui`,
    provinceNotSet: "Province non choisie",
    accountCount: (count: number) =>
      `${count} ${count === 1 ? "compte" : "comptes"}`,
    backToSamples: "Retour aux exemples",
    navLabel: "Sections du formulaire",
    people: {
      you: "Vous",
      partner: "Partenaire",
    },
    errorsHeading: (count: number) =>
      `Corrigez ${count} ${count === 1 ? "champ" : "champs"} avant de voir les résultats`,
    warningsHeading: (count: number) => `Avertissements (${count})`,
    warningsIntro:
      "Ils ne bloquent pas la projection, mais examinez-les avant de vous fier aux résultats.",
    nav: {
      you: "Vous",
      youPartner: "Vous et votre partenaire",
      assumptions: "Hypothèses",
      accounts: "Comptes",
      debts: "Dettes",
      pensions: "Rentes",
      disability: "Soutien à l'invalidité",
      expenses: "Dépenses de retraite",
      datedAmounts: "Montants datés",
      home: "Achats de propriété",
    },
    sections: {
      identity: {
        title: "Vous",
        titlePartner: "Vous et votre partenaire",
        description:
          "Un nom et un sous-titre pour le plan, puis la date de naissance, la province et les âges qui en déterminent la forme. Il n'y a pas de date de naissance ni de province par défaut.",
        descriptionPartner:
          "Un nom et un sous-titre pour le plan, puis la province commune et, pour chaque personne, la date de naissance, les âges et les paramètres de retraite immobilisée. Le partenaire est facultatif.",
        summary: (province: string, age: string) =>
          `${province} · retraite à ${age} ans`,
      },
      assumptions: {
        title: "Hypothèses",
        description:
          "L'inflation, la durée de projection, le RPC/RRQ et la SV, l'invalidité RPC/RRQ facultative et le revenu après impôt visé. Les prestations et la cible conservent le montant et l'unité saisis; le modèle calcule la valeur annuelle.",
        summary: (inflation: string, target: string) =>
          `${inflation} % d'inflation · cible ${target} par année`,
      },
      accounts: {
        title: "Comptes",
        description:
          "Chaque compte a un type légal. Le type n'est jamais déduit de son nom ou de son véhicule.",
        summary: (count: number) =>
          count > 0
            ? `${count} ${count === 1 ? "compte" : "comptes"}`
            : "Aucun compte pour l'instant",
      },
      debts: {
        title: "Dettes",
        description:
          "Prêts, stratégie de remboursement et sommes forfaitaires facultatives. La dette est affichée dans son propre panneau et n'est jamais fusionnée à la valeur nette.",
        summary: (count: number, strategy: string) =>
          `${count} ${count === 1 ? "prêt" : "prêts"} · ${strategy}`,
      },
      pensions: {
        title: "Rentes à prestations déterminées",
        description:
          "Revenu à prestations déterminées, y compris une prestation de raccordement facultative et l'indexation au IPC.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "rente" : "rentes"}`,
      },
      disability: {
        title: "Soutien provincial à l'invalidité",
        description:
          "Revenu d'invalidité non imposable et neutre quant à la province, sur une plage d'âges, avec une part d'indexation facultative. L'application ne vérifie ni l'admissibilité, ni le revenu, ni les limites d'actifs.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "soutien" : "soutiens"}`,
      },
      expenses: {
        title: "Dépenses de retraite ponctuelles",
        description:
          "Besoins de dépenses après impôt datés, comme un toit, une voiture ou des soins. Le montant est en dollars d'aujourd'hui et s'ajoute à la cible de l'année de décaissement.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "dépense ponctuelle" : "dépenses ponctuelles"}`,
      },
      events: {
        title: "Cotisations et retraits datés",
        description:
          "Les montants positifs ajoutent au compte; les montants négatifs retirent.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "montant daté" : "montants datés"}`,
      },
      home: {
        title: "Achats de propriété et transferts de CELIAPP",
        description:
          "Modélisez un achat sous le RAP ou avec un CELIAPP, ainsi que les transferts entre un CELIAPP et un REER/FERR. L'application calcule les soldes et l'échéancier de remboursement; elle ne vérifie pas l'admissibilité ni les droits de cotisation.",
        summary: (purchases: number, transfers: number) =>
          `${purchases} ${
            purchases === 1 ? "achat" : "achats"
          } · ${transfers} ${transfers === 1 ? "transfert" : "transferts"}`,
      },
    },
    fields: {
      planName: "Nom du plan (facultatif)",
      planTagline: "Sous-titre (facultatif)",
      birthDate: "Date de naissance",
      owner: "Titulaire",
      contributor: "Cotisant",
      pensionSplit: "Fractionner le revenu de pension admissible",
      pensionSplitTitle: "Fractionnement du revenu de pension",
      pensionSplitPercent: "Part du revenu de pension admissible (%)",
      pensionSplitFrom: "Fractionnement depuis",
      pensionSplitTo: "Fractionnement vers",
      survivorTitle: "Survivant",
      survivorSpending: "Dépenses du survivant (%)",
      cppSurvivor: "RPC/RRQ du survivant (%)",
      survivorPercent: "Prestation du survivant (%)",
      province: "Province de résidence",
      lifJurisdiction: "Juridiction du FRV",
      liraUnlock: "Déblocage du CRI à la conversion (%)",
      planStartAge: "Âge de la retraite (début du plan)",
      planEndAge: "Âge de fin du plan",
      rrspConversionAge: "Âge de conversion du REER",
      liraConversionAge: "Âge de conversion du CRI",
      inflationRate: "Taux d'inflation (%)",
      desiredIncome: "Revenu après impôt souhaité",
      desiredIncomeUnit: "Unité du revenu",
      horizon: "Durée de projection",
      horizonUnit: "Unité de durée",
      cppAt65: "RPC/RRQ à 65 ans",
      cppUnit: "Unité du montant RPC/RRQ",
      cppStartAge: "Âge de début du RPC/RRQ",
      cppDisabilityAmount: "Prestation d'invalidité RPC/RRQ (facultative)",
      cppDisabilityUnit: "Unité du montant d'invalidité RPC/RRQ",
      cppDisabilityStartAge: "Âge de début de l'invalidité RPC/RRQ",
      oasAt65: "SV à 65 ans",
      oasUnit: "Unité du montant SV",
      oasStartAge: "Âge de début de la SV",
      accountType: "Type de compte",
      accountName: "Nom du compte",
      vehicle: "Véhicule ou produit (facultatif)",
      startBalance: "Solde de départ",
      contributionAmount: "Montant de la cotisation",
      contributionFrequency: "Fréquence des cotisations",
      paymentFrequency: "Fréquence des paiements",
      employeeContribution: "Montant de votre cotisation",
      employerContribution: "Montant de la cotisation de l'employeur",
      pensionableEarnings: "Rémunération admissible",
      salaryFrequency: "Fréquence de paie",
      contributionBasis: "Base de cotisation",
      employeeContributionPercent: "Votre cotisation (%)",
      employerContributionPercent: "Cotisation de l'employeur (%)",
      employerCapBasis: "Base du plafond de l'employeur",
      employerAnnualCap: "Plafond annuel de l'employeur",
      employerAnnualCapPercent: "Plafond annuel de l'employeur (%)",
      dcConversion: "À la retraite, convertir en",
      startingContributionBasis: "Base de cotisation au départ",
      annualGrantAmount: "Subvention annuelle",
      annualBondAmount: "Obligation annuelle",
      annualReturn: "Rendement annuel (%)",
      retirementAllocation: "Répartition au décaissement",
      retirementAllocationShare: "Part transférée au décaissement (%)",
      retirementAllocationReturn: "Rendement après le transfert (%)",
      retirementAllocationVehicle:
        "Véhicule après le transfert (facultatif)",
      retirementAllocationBlend: (blended: string) =>
        `Rendement mixte au décaissement : ${blended}.`,
      openedOn: "Premier CELIAPP ouvert (AAAA-MM)",
      tfsaRetirement: "Ce CELI est réservé à la retraite",
      transferFrom: "Transfert depuis",
      transferTo: "Transfert vers",
      homeProgram: "Programme",
      repaymentMode: "Remboursement",
      annualAmount: "Remboursement annuel personnalisé",
      repaymentAccount: "Compte de remboursement",
      debtStrategy: "Stratégie de remboursement",
      topUpAmount: "Montant du versement supplémentaire",
      topUpFrequency: "Fréquence du versement supplémentaire",
      loanRecycleFreedPayment:
        "Garder ce paiement dans le bassin de remboursement lorsque le prêt est remboursé",
      rolloverEnabled:
        "Envoyer le paiement restant aux placements une fois les dettes payées",
      rolloverTarget: "Cible de réaffectation",
      rolloverVehicle: "Correspondance du véhicule de réaffectation",
      loanName: "Nom du prêt",
      balance: "Solde",
      paymentMode: "Saisie du prêt",
      paymentAmount: "Montant du paiement",
      amortizationTerm: "Durée du prêt",
      termUnit: "Unité de durée",
      loanRate: "Taux d'intérêt (%)",
      date: "Date",
      amount: "Montant",
      expenseLabel: "Libellé (facultatif)",
      applyTo: "Appliquer à",
      pensionName: "Nom de la rente",
      pensionStartAge: "Âge de début",
      benefitAmount: "Prestation de retraite",
      pensionUnit: "Unité du montant de la prestation",
      bridge: "Raccordement jusqu'à 65 ans",
      indexingShare: "Part d'indexation à l'IPC (%)",
      supportName: "Nom du programme",
      supportBenefitAmount: "Montant de la prestation",
      supportUnit: "Unité du montant de la prestation",
      supportStartAge: "Âge de début",
      supportEndAge: "Âge de fin",
      supportIndexingShare: "Part d'indexation (%)",
      account: "Compte",
    },
    hints: {
      planName:
        "Affiché comme titre dans les résultats et pour le plan enregistré. Laissez vide pour conserver le titre générique.",
      planTagline:
        "Une courte phrase sous le titre. Laissez vide pour omettre la description plutôt que de répéter les faits du plan. Jusqu'à 160 caractères.",
      addPartner:
        "Facultatif. Ajoutez une deuxième personne pour modéliser un couple ; laissez vide pour un plan individuel.",
      partnerOwnsAssets: (accounts: number, pensions: number) => {
        const parts = [
          accounts > 0
            ? `${accounts} ${accounts === 1 ? "compte" : "comptes"}`
            : "",
          pensions > 0
            ? `${pensions} ${pensions === 1 ? "rente" : "rentes"}`
            : "",
        ].filter(Boolean);
        return `Ce partenaire possède ${parts.join(" et ")}. Réaffectez-les ou supprimez-les avant de retirer le partenaire.`;
      },
      pensionSplit:
        "Seul le revenu de pension admissible est fractionné. Choisissez la direction et le pourcentage ; le modèle n'optimise jamais le fractionnement.",
      survivor:
        "L'âge de fin de plan le plus rapproché est traité comme le premier décès ; l'âge le plus éloigné fixe l'horizon du ménage. Les dépenses du survivant s'appliquent à la cible de style de vie ; les dettes, les remboursements du RAP et les dépenses ponctuelles gardent leurs propres règles.",
      survivorPercent:
        "Part de la rente viagère versée au survivant. La prestation de raccordement cesse à 65 ans ou au premier décès.",
      planEndAge:
        "L'âge de fin de plan le plus rapproché est traité comme le premier décès ; l'âge le plus éloigné fixe l'horizon du ménage.",
      birthDate:
        "AAAA-MM-JJ. Détermine les changements d'âge, le début du décaissement et les minimums de l'ARC.",
      province: "Détermine les règles fiscales.",
      lifJurisdiction:
        "Peut être fédérale même si la résidence est provinciale.",
      liraUnlock:
        "Plafonné selon la juridiction et l'âge de conversion; s'applique aux CRI et aux soldes CD immobilisés.",
      planStartAge:
        "50 à 109. Lorsque votre âge atteint cette valeur, le décaissement commence le 1er janvier suivant.",
      rrspConversion: "Âge auquel les REER sont traités comme un revenu de FERR.",
      liraConversion: "Âge auquel les CRI deviennent un FRV ou un REER.",
      inflation:
        "Indexe les tranches, les prestations, les cibles et le seuil de la SV.",
      desiredIncome:
        "Dollars d'aujourd'hui. Utilisez 0 s'il n'y a pas de cible; les résultats montrent ce que le plan peut soutenir.",
      horizon:
        "Fixe la fenêtre d'accumulation d'un plan de projection seulement. Les montants datés à l'extérieur ne sont pas appliqués.",
      horizonNotUsed:
        "Non utilisée pour ce plan. Un plan avec décaissement va d'aujourd'hui au début du décaissement ; la valeur est conservée pour un plan de projection seulement.",
      vehicle:
        "Pour l'affichage et la correspondance de réaffectation; aucun sens fiscal.",
      retirementAllocationShare:
        "Part du compte transférée au début du décaissement du titulaire : janvier de l'année de retraite, ou la première année modélisée si la personne est déjà retraitée. Le mélange est supposé rééquilibré chaque année ; le modèle ne suit aucun solde de poche distinct.",
      retirementAllocationReturn:
        "Rendement nominal annuel de la part transférée. La part restante conserve le rendement annuel du compte.",
      retirementAllocationVehicle:
        "Étiquette d'affichage seulement. Texte libre ; aucune recommandation de produit.",
      contributor:
        "Même que le titulaire pour un REER personnel. Un cotisant différent indique un REER de conjoint : les retraits sont déclarés sur la déclaration du cotisant lorsque celui-ci a cotisé l'année du retrait ou l'une des deux années précédentes, jusqu'à concurrence de ces cotisations. Séparez les cotisations personnelles et de conjoint en deux comptes.",
      contributionAmount:
        "Saisi par paiement prévu; le modèle ajoute l'équivalent mensuel jusqu'à la retraite.",
      employeeContribution:
        "Votre propre montant de cotisation, saisi par paiement prévu.",
      employeeContributionPercent:
        "Pourcentage du salaire annuel, réparti également sur douze mois.",
      employerContribution:
        "Payée par l'employeur à la même fréquence que le montant de l'employé. Incluse dans le solde et les flux de trésorerie du portefeuille; le solveur de cotisation supplémentaire la laisse fixe.",
      employerContributionPercent:
        "Pourcentage du salaire annuel, avant tout plafond annuel de l'employeur.",
      pensionableEarnings:
        "Saisi selon la fréquence de paie; le salaire annuel sert uniquement aux cotisations en pourcentage et au plafond en pourcentage.",
      cppMaximum: (annual: string, monthly: string) =>
        `Maximum de 2026 : ${annual} par année (${monthly} par mois). La plupart des gens reçoivent moins; remplacez ce montant par votre estimation de Service Canada ou de Retraite Québec.`,
      oasMaximum: (annual: string, monthly: string) =>
        `Maximum de 2026 : ${annual} par année (${monthly} par mois) pour 40 ans de résidence au Canada. La plupart des gens reçoivent moins; remplacez ce montant par votre estimation de Service Canada.`,
      cppStartAge:
        "60 à 70. Le modèle applique l'ajustement pour un début anticipé ou reporté.",
      cppDisability:
        "Laissez vide si vous ne recevez pas de prestation d'invalidité RPC/RRQ. Elle est imposable, indexée au taux d'inflation du plan et cesse à 65 ans. La retraite RPC/RRQ commence alors à 65 ans.",
      cppDisabilityStartAge:
        "18 à 64 ans. La prestation cesse l'année de vos 65 ans.",
      oasStartAge:
        "65 à 70. Le modèle applique l'ajustement pour un début reporté.",
      rdsp:
        "Les cotisations REEI cessent après décembre de l'année de vos 59 ans, et les retraits PVID peuvent commencer à 60 ans. Les subventions et obligations sont ajoutées mensuellement jusqu'en décembre de l'année de vos 49 ans. L'application ne vérifie pas l'admissibilité et n'applique pas les plafonds de subvention et d'obligation.",
      startingContributionBasis:
        "Part du solde de départ provenant de vos propres cotisations après impôt. Les cotisations régulières s'ajoutent à cette base; la croissance, les subventions et les obligations non. Les retraits sont répartis au prorata entre les montants imposables et non imposables.",
      annualGrantAmount:
        "Subvention annuelle facultative (par exemple, la Subvention canadienne pour l'épargne-invalidité). Vous saisissez le montant; l'application n'effectue ni test de revenu ni jumelage. Elle est répartie mensuellement jusqu'en décembre de l'année de vos 49 ans. Plafond viager de la subvention : 70 000 $.",
      annualBondAmount:
        "Obligation annuelle facultative (par exemple, l'Obligation canadienne pour l'épargne-invalidité). Vous saisissez le montant; l'application n'effectue pas de test de revenu. Elle est répartie mensuellement jusqu'en décembre de l'année de vos 49 ans. Plafond viager de l'obligation : 20 000 $.",
      supportName:
        "Texte libre, par exemple ODSP, AISH ou PWD. L'application ne vérifie pas les règles des programmes.",
      supportBenefit:
        "Neutre quant à la province. Saisissez le montant reçu; l'application ne vérifie ni l'admissibilité, ni le revenu, ni les limites d'actifs.",
      supportStartAge: "Âge auquel le soutien commence.",
      supportEndAge:
        "Âge auquel le soutien prend fin; doit être postérieur à l'âge de début.",
      supportIndexingShare:
        "Part de l'IPC appliquée chaque année. 0 % maintient la prestation fixe; 100 % l'indexe entièrement.",
      annualEquivalent: (amount: string) => `= ${amount} par année.`,
      monthlyEquivalent: (amount: string) => `= ${amount} par mois.`,
      roundedAnnual: (previous: string, current: string) =>
        `Arrondi au cent près : ${current} par année (auparavant ${previous}).`,
      roundedMonthly: (previous: string, current: string) =>
        `Arrondi au cent près : ${current} par mois (auparavant ${previous}).`,
      contributionBasis:
        "Les montants en dollars sont saisis par paiement prévu; pourcentage utilise le salaire annuel saisi ci-dessus pour les deux parts.",
      employerCapBasis:
        "Choisissez si le plafond est un montant annuel en dollars ou un pourcentage du salaire annuel.",
      employerAnnualCap:
        "Facultatif. Plafonne la part de l'employeur chaque année civile. La part de l'employé n'est pas plafonnée; vide signifie aucun plafond. Pour un début en cours d'année, saisissez le plafond restant pour cette année.",
      employerAnnualCapPercent:
        "Facultatif. Plafonne la part de l'employeur à ce pourcentage du salaire annuel chaque année civile. Vide signifie aucun plafond. Pour un début en cours d'année, saisissez le pourcentage correspondant au plafond restant.",
      dcConversion:
        "FRV utilise votre juridiction de FRV et votre pourcentage de déblocage du CRI. REER traite le solde comme un REER non immobilisé jusqu'à l'âge de conversion du REER.",
      tfsaRetirement:
        "L'intention de retraite est distincte du type légal du compte.",
      topUpAmount: "Paiement supplémentaire ajouté au bassin de remboursement.",
      paymentMode:
        "Choisissez si vous connaissez le paiement ou la durée. Le changement résout l'autre valeur pour conserver le plan.",
      amortizationTerm:
        "Le paiement est dérivé du solde, du taux, de la durée et de la fréquence de paiement avec une capitalisation mensuelle.",
      derivedLoanPayment: (
        perPayment: string,
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `Paiement dérivé : ${perPayment} par paiement ; ${monthlyEquivalent} par mois ; ${annualTotal} par année (${payments} paiements).`,
      paymentFrequency: (
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `${payments} paiements par an ; ${monthlyEquivalent} par mois ; ${annualTotal} par année.`,
      contributionFrequency: (
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `${payments} cotisations par an ; ${monthlyEquivalent} par mois ; ${annualTotal} par année.`,
      topUpFrequency: (
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `${payments} versements par an ; ${monthlyEquivalent} par mois ; ${annualTotal} par année.`,
      rolloverTarget:
        "Une cible explicite qui ne correspond à aucun compte n'alloue rien.",
      rolloverVehicle: "Utilisez « N'importe lequel » pour tout véhicule.",
      rolloverPayment:
        "Utilise ce qui reste du paiement mensuel après la dernière dette.",
      date:
        "Le modèle applique le montant dans le mois choisi; le jour est conservé pour référence.",
      expenseLabel:
        "Affiché avec l'année touchée dans les résultats et le rapport imprimé.",
      eventAmount: "Positif ajoute; négatif retire.",
      eventAccount: "Choisissez le compte auquel ce montant appartient.",
      openedOn:
        "Facultatif. Démarre la période de participation de 15 ans du CELIAPP; l'application ne calcule pas les droits de cotisation.",
      transfer:
        "Transferts directs seulement. CELIAPP vers REER/FERR et REER vers CELIAPP sont libres d'impôt; l'application ne vérifie pas les droits.",
      homePurchase:
        "Présume que vous respectez les conditions de l'ARC. L'application ne vérifie pas le statut de premier acheteur, la participation antérieure ni les plafonds.",
      repayment:
        "Le minimum répartit le solde restant sur les années restantes. Le montant personnalisé est nominal; un manque au-dessus du minimum devient un revenu imposable.",
    },
    placeholders: {
      planName: "Par exemple, Mon plan de retraite",
      planTagline: "Par exemple, Prendre ma retraite à 62 ans et garder le chalet",
      province: "Choisissez une province",
      jurisdiction: "Choisissez une juridiction",
      accountType: "Choisissez un type",
      dcConversion: "Choisissez une conversion",
      account: "Choisissez un compte",
    },
    options: {
      avalanche: "Avalanche — taux le plus élevé d'abord",
      snowball: "Boule de neige — plus petit solde d'abord",
      frequencyAnnual: "Annuel",
      frequencyMonthly: "Mensuel",
      frequencySemiMonthly: "Deux fois par mois",
      frequencyBiWeekly: "Aux deux semaines",
      frequencyWeekly: "Hebdomadaire",
      unitMonthly: "Par mois",
      unitAnnual: "Par année",
      proportional: "Proportionnel — réparti entre les comptes",
      allDebts: "Toutes les dettes",
      years: "Années",
      months: "Mois",
      hbp: "Régime d'accession à la propriété (REER)",
      fhsa: "Retrait admissible d'un CELIAPP",
      dcLif: "FRV — immobilisé",
      dcRrsp: "REER — non immobilisé",
      dollars: "Dollars",
      percentOfSalary: "Pourcentage du salaire",
      paymentModePayment: "Montant du paiement",
      paymentModeTerm: "Durée du prêt",
      lockedRolloverTarget:
        "rente CD immobilisée — ne peut pas recevoir de réaffectation",
      minimum: "Minimum requis",
      custom: "Montant annuel personnalisé",
      none: "Ne rien rembourser",
      sameAsSource: "Même compte que la source",
      sameAsOwner: "Même que le titulaire",
    },
    buttons: {
      addPartner: "Ajouter un partenaire",
      removePartner: "Retirer le partenaire",
      addAccount: "Ajouter un compte",
      addLoan: "Ajouter un prêt",
      addLumpSum: "Ajouter une somme forfaitaire",
      addPension: "Ajouter une rente",
      addProvincialSupport: "Ajouter un soutien provincial à l'invalidité",
      addDebt: "Ajouter une dette",
      addDefinedBenefit: "Ajouter une rente à prestations déterminées",
      addExpense: "Ajouter une dépense de retraite",
      addDatedAmount: "Ajouter un montant daté",
      addHomePurchase: "Ajouter un achat de propriété",
      addTransfer: "Ajouter un transfert",
      removeAccount: (title: string) => `Supprimer le compte ${title}`,
      removeLoan: (title: string) => `Supprimer le prêt ${title}`,
      removeLumpSum: (index: number) =>
        `Supprimer la somme forfaitaire ${index}`,
      removePension: (title: string) => `Supprimer la rente ${title}`,
      removeProvincialSupport: (index: number) =>
        `Supprimer le soutien provincial ${index}`,
      removeExpense: (index: number) => `Supprimer la dépense ${index}`,
      removeDatedAmount: (index: number) =>
        `Supprimer le montant daté ${index}`,
      removeHomePurchase: (index: number) =>
        `Supprimer l'achat de propriété ${index}`,
      removeTransfer: (index: number) =>
        `Supprimer le transfert ${index}`,
    },
    loans: "Prêts",
    loanRecyclingNote:
      "Les paiements cochés restent dans le bassin et suivent l'ordre Avalanche ou Boule de neige. Décochez pour libérer ce paiement lorsque le prêt est remboursé.",
    lumpSums: "Sommes forfaitaires",
    homePurchases: "Achats de propriété",
    transfers: "Transferts",
    noLoans: "Aucun prêt ajouté pour l'instant.",
    noLumpSums: "Aucune somme forfaitaire ajoutée pour l'instant.",
    noHomePurchases: "Aucun achat de propriété ajouté pour l'instant.",
    noTransfers: "Aucun transfert ajouté pour l'instant.",
    emptyAccounts:
      "Aucun compte pour l'instant. Ajoutez un REER, un CELI, un CELIAPP, un REEI, un CRI, un FRV, une rente CD, un FERR ou un compte imposable pour commencer la projection.",
    accountLegalHint:
      "Il s'agit de l'identité légale du compte, pas d'une étiquette.",
    accountTypeHints: {
      RRSP: "Régime enregistré d'épargne-retraite. Un plan pour deux personnes peut nommer un cotisant pour l'attribution au conjoint.",
      RRIF: "Fonds enregistré de revenu de retraite. Les cotisations régulières ne sont pas modélisées.",
      LIRA: "Compte de retraite immobilisé. Les cotisations régulières ne sont pas modélisées.",
      LIF: "Fonds de revenu viager. Les cotisations régulières ne sont pas modélisées.",
      DC: "Régime de retraite à cotisations déterminées. Les cotisations de l'employé et de l'employeur peuvent être en dollars ou en pourcentage du salaire ; un plafond annuel facultatif de l'employeur s'applique. Le solde se convertit à la retraite.",
      TFSA: "Compte d'épargne libre d'impôt.",
      FHSA:
        "Compte d'épargne libre d'impôt pour l'achat d'une première propriété. Projection seulement; transférez ou retirez avant le décaissement.",
      RDSP: "Régime enregistré d'épargne-invalidité. Les cotisations sont après impôt; les subventions et obligations sont saisies par l'utilisateur.",
      "Non-Registered": "Compte imposable. Projection seulement dans la v1.",
    },
    typeRequired: "Type requis",
    dateRequired: "Date requise",
    definedBenefit: "Prestations déterminées",
    federal: "Fédéral (FED)",
    modules: {
      label: "Ajouter une autre partie de votre plan",
      title: "Ajouter une autre partie de votre plan",
      copy: "Seules les parties ajoutées apparaissent dans le plan et les résultats.",
      hint: "Ajoutez un compte avant d'ajouter un montant daté.",
    },
    unknownAccount: (id: string) => `Compte inconnu (${id})`,
    unknownLoan: (id: string) => `Prêt inconnu (${id})`,
    removeAccountTitle: "Supprimer ce compte?",
    removeLoanTitle: "Supprimer ce prêt?",
    removePartnerTitle: "Retirer le partenaire?",
    removeAccountAction: "Supprimer le compte",
    removeLoanAction: "Supprimer le prêt",
    removePartnerAction: "Retirer le partenaire",
    removeAccountConfirm: (linked: string) =>
      `Supprimer ce compte supprime aussi ${linked}. Continuer?`,
    removeLoanConfirm: (targets: number) =>
      `Supprimer ce prêt efface ${targets} ${
        targets === 1 ? "cible de somme forfaitaire" : "cibles de sommes forfaitaires"
      }. Continuer?`,
    removePartnerConfirm:
      "Cela retire la date de naissance, les âges, les paramètres de retraite immobilisée et le RPC/SV du partenaire.",
    linkedDated: (count: number) =>
      `${count} ${count === 1 ? "montant daté lié" : "montants datés liés"}`,
    rolloverTarget: "la cible de réaffectation de la dette",
    joinAnd: " et ",
    accountPreview: {
      dc: (employee: string, employer: string) =>
        `Cotisations mensuelles : ${employee} employé, ${employer} employeur.`,
      dcPerPayment: (
        employee: string,
        employer: string,
        payments: number,
      ) =>
        `Par paiement sur ${payments} paiements par an : ${employee} employé, ${employer} employeur.`,
      dcCapReached: (month: string) =>
        `Le plafond de l'employeur est atteint en ${month}.`,
      dcCapNotReached:
        "Le plafond de l'employeur n'est pas atteint cette année.",
    },
    item: {
      account: (index: number) => `Compte ${index}`,
      loan: (index: number) => `Prêt ${index}`,
      lumpSum: (index: number) => `Somme forfaitaire ${index}`,
      pension: (index: number) => `Rente ${index}`,
      provincialSupport: (index: number) => `Soutien provincial ${index}`,
      expense: (index: number) => `Dépense de retraite ${index}`,
      datedAmount: (index: number) => `Montant daté ${index}`,
      homePurchase: (index: number) => `Achat de propriété ${index}`,
      transfer: (index: number) => `Transfert ${index}`,
      partner: "Partenaire",
    },
  },
  capacity: {
    contributions: "Cotisations",
    return: "Rendement",
    income: "Revenu",
    noExtraContributions: "Aucune cotisation mensuelle supplémentaire n'est nécessaire.",
    noContributions:
      "Aucune cotisation mensuelle n'est inscrite. Ajoutez une cotisation mensuelle dans l'éditeur du plan pour modéliser l'écart.",
    contributionsCapped:
      "Augmenter les cotisations actuelles dans la limite modélisée ne comble pas l'écart.",
    addMonthly: (extra: string, total: string) =>
      `Ajoutez ${extra} par mois, ce qui porte les cotisations mensuelles totales à ${total}.`,
    noReturnChange: "Aucun changement de rendement n'est nécessaire.",
    noReturns:
      "Le plan n'a aucun compte de placement dont le rendement pourrait changer.",
    returnsUnreachable:
      "La cible n'est pas atteignable avec les rendements modélisés aux cotisations actuelles.",
    addReturn: (delta: string) =>
      `Ajoutez ${delta}/an au rendement actuel de chaque compte.`,
    incomeMatches: (target: string) =>
      `Le revenu durable correspond à la cible de ${target}.`,
    incomeAbove: (surplus: string, target: string) =>
      `Le revenu durable dépasse la cible de ${target} de ${surplus} par année.`,
    incomeGap: (target: string, sustainable: string, gap: string) =>
      `Cible ${target} · durable ${sustainable} · écart ${gap} par année, en dollars d'aujourd'hui.`,
    assumptions: (taxYear: number, endAge: number) =>
      `Suppose des rendements nominaux, les règles fiscales de ${taxYear}, la cible indexée à l'inflation et le plan jusqu'à ${endAge} ans. Mécanique seulement; ne constitue pas un conseil financier, fiscal ou juridique.`,
    noTarget:
      "Indiquez un revenu après impôt souhaité dans l'éditeur du plan pour le comparer à ce que le plan peut soutenir.",
    targetMet: (target: string, endAge: number) =>
      `La cible de ${target} est atteinte chaque année de décaissement, jusqu'à ${endAge} ans.`,
    targetMetWithDebt: (target: string, endAge: number) =>
      `La cible continue de ${target} et les paiements de dette modélisés sont atteints chaque année de décaissement, jusqu'à ${endAge} ans.`,
    debtPhaseThrough: (
      endYear: string,
      nextYear: string,
      ongoingTarget: string,
    ) =>
      `La cible comprend les paiements de dette modélisés jusqu'en ${endYear}. À partir de ${nextYear}, la cible continue est de ${ongoingTarget} par année en dollars d'aujourd'hui.`,
    debtPhaseToPlanEnd:
      "La cible comprend les paiements de dette modélisés jusqu'à la fin du plan; la phase continue inférieure ne s'applique pas dans ce plan.",
    eyebrow: "Vérification de la réalité du revenu",
    title: "Ce que le plan peut soutenir",
    leadBefore: "Avec les données actuelles, ce plan peut verser environ ",
    leadAfter: (endAge: number) =>
      ` par année après impôt, en dollars d'aujourd'hui, jusqu'à ${endAge} ans.`,
    leadAfterWithDebt: (endAge: number) =>
      ` par année après impôt pour les dépenses courantes, en dollars d'aujourd'hui, jusqu'à ${endAge} ans; les paiements de dette s'ajoutent pendant qu'ils durent.`,
    whatWouldItTake: "Que faudrait-il?",
    assumptionDriven: "Selon les hypothèses",
    shortfall: {
      oneYear: (target: string, age: number | null) =>
        `La cible de ${target} n'est pas atteinte dans l'année de décaissement${
          age === null ? "" : `, à ${age} ans`
        }.`,
      anyYear: (target: string, years: number) =>
        `La cible de ${target} n'est atteinte dans aucune des ${years} années de décaissement.`,
      oneOf: (target: string, age: number | null) =>
        `La cible de ${target} n'est pas atteinte dans 1 des années de décaissement${
          age === null ? "" : `, à ${age} ans`
        }.`,
      countOf: (
        target: string,
        count: number,
        years: number,
        age: number | null,
      ) =>
        `La cible de ${target} n'est pas atteinte dans ${count} des ${years} années de décaissement${
          age === null ? "" : `; la première est à ${age} ans`
        }.`,
      steppedOneYear: (age: number | null) =>
        `La cible par étapes n'est pas atteinte dans l'année de décaissement${
          age === null ? "" : `, à ${age} ans`
        }.`,
      steppedAnyYear: (years: number) =>
        `La cible par étapes n'est atteinte dans aucune des ${years} années de décaissement.`,
      steppedOneOf: (age: number | null) =>
        `La cible par étapes n'est pas atteinte dans 1 des années de décaissement${
          age === null ? "" : `, à ${age} ans`
        }.`,
      steppedCountOf: (count: number, years: number, age: number | null) =>
        `La cible par étapes n'est pas atteinte dans ${count} des ${years} années de décaissement${
          age === null ? "" : `; la première est à ${age} ans`
        }.`,
      oneOffCause: (amount: string) =>
        `Le premier manque comprend une dépense ponctuelle de ${amount}.`,
      endsAt: (amount: string) =>
        `Le portefeuille se termine à ${amount} en dollars d'aujourd'hui.`,
    },
  },
  summary: {
    planSummary: "Sommaire du plan",
    noTarget: "Aucune cible après impôt établie",
    targetMet: "Cible atteinte",
    shortfall: (amount: string, target: string) =>
      `Écart de ${amount} · cible ${target}`,
    firstYearIncome: "Revenu de la première année",
    sustainableIncome: "Revenu durable",
    sustainableIncomeSub: (endAge: number) =>
      `Aucune cible après impôt établie · revenu durable maximal jusqu'à ${endAge} ans, en dollars d'aujourd'hui`,
    monthlyPayment: "Paiement mensuel initial",
    minimumsTopUp: "Équivalents mensuels plus versement supplémentaire",
    strategy: "Stratégie",
    rolloverEnabled: "Réaffectation activée",
    rolloverOff: "Réaffectation désactivée",
    planHorizon: "Horizon du plan",
    survivorTransition: "Transition au survivant",
    survivorSpending: (percent: number) =>
      `${percent} % de la cible de style de vie`,
    horizon: (start: number, end: number) => `De ${start} à ${end} ans`,
    drawdownRetired: "Décaissement annuel à partir des soldes d'aujourd'hui",
    drawdown: "Mensuel avant la retraite, annuel pendant le décaissement",
    projectionOnly: "Plan de projection seulement",
    preRetirement: "Projection avant la retraite",
  },
  cover: {
    debtFree: "Sans dette",
    debtRemaining: "Dette restante",
    endOfHorizon: "À la fin de l'horizon",
    startingDebt: "Dette de départ",
    loans: (count: number) => `${count} ${count === 1 ? "prêt" : "prêts"}`,
    portfolioToday: "Portefeuille aujourd'hui",
    portfolioAtRetirement: "Portefeuille à la retraite",
    retiredAt: (age: number) => `Retraite à ${age} ans`,
    atAge: (age: number) => `À ${age} ans`,
    projectedBalance: "Solde projeté",
    atYear: (year: string) => `En ${year}`,
  },
  charts: {
    legendAria: (title: string) => `Légende de ${title}`,
    expand: "Agrandir",
    expandAria: (title: string) => `Agrandir le graphique : ${title}`,
    viewDataTable: "Voir le tableau de données",
    tableAria: (caption: string) => `Tableau de données : ${caption}`,
    fullscreen: "Plein écran",
    exitFullscreen: "Quitter le plein écran",
    closeAria: "Fermer le graphique agrandi",
    rotateHint: "Tournez l'appareil pour une vue plus large.",
    dialogNote:
      "Agrandissement visuel du graphique. Le tableau de données reste dans la carte.",
    overview: {
      tooltip: (year: number, age: number) => `${year} · ${age} ans`,
      netWorth: "Solde du portefeuille",
      debtFree: "Sans dette",
      drawdownStart: "Début du décaissement",
      retirement: "Retraite",
      planEnd: "Fin du plan",
      title: "Solde du portefeuille dans le temps",
      descriptionRetiredDrawdown:
        "Décaissement à partir des soldes d'aujourd'hui, avec la dette éteinte dans la même vue.",
      descriptionDrawdown:
        "Préretraite, décaissement à la retraite et dette éteinte en une seule ligne continue.",
      descriptionRetiredOnly:
        "Une chronologie de projection seulement; aucun compte ni rente n'entre en décaissement.",
      descriptionAccumulation:
        "La projection avant la retraite, avant le début du décaissement.",
      captionRetiredDrawdown:
        "Solde du portefeuille par période, annuel pendant les années de décaissement.",
      captionRetiredOnly:
        "Solde du portefeuille par mois pour un plan de projection seulement.",
      captionDefault:
        "Solde du portefeuille par période. Mensuel avant la retraite, annuel à la retraite.",
    },
  },
  detailCharts: {
    incomeEyebrow: "Revenu de retraite",
    incomeTitle: "Revenu par source",
    incomeDescription:
      "D'où vient chaque dollar de retraite, par rapport à la cible après impôt.",
    incomeCaption: "Revenu de retraite annuel par source.",
    government: "Gouvernement",
    dbPension: "Rente PD",
    lif: "FRV",
    rrif: "FERR",
    rrsp: "REER",
    rdsp: "REEI",
    unlockedLira: "CRI débloqué",
    tfsa: "CELI",
    netIncome: "Revenu net",
    target: "Cible",
    oneOffExpense: "Dépense ponctuelle",
    debtFree: "Sans dette",
    taxEyebrow: "Impôt",
    taxTitle: "Brut, impôt et net",
    taxDescription:
      "L'écart entre le revenu du portefeuille et des prestations et ce qui reste après l'impôt sur le revenu canadien.",
    grossIncome: "Revenu brut",
    estimatedTax: "Impôt estimé",
    taxCaption: "Revenu brut annuel, impôt estimé et revenu net.",
    gross: "Brut",
    tax: "Impôt",
    net: "Net",
    portfolioEyebrow: "Portefeuille",
    portfolioTitle: "Composition du portefeuille",
    portfolioDescription:
      "Comment les comptes enregistrés et le CELI sont décaissés pendant la retraite.",
    portfolioCaption:
      "Soldes des comptes à la fin de chaque année de retraite.",
    total: "Total",
  },
  debt: {
    eyebrow: "Dette",
    title: "La trajectoire de remboursement",
    description: (
      strategy: string,
      recycling: "all" | "some" | "none",
      rollover: boolean,
    ) => {
      const base =
        recycling === "all"
          ? `Ordre ${strategy} ; les paiements des prêts remboursés restent dans le bassin et vont aux prêts restants.`
          : recycling === "some"
            ? `Ordre ${strategy} ; certains paiements de prêts remboursés restent dans le bassin et d'autres sont libérés.`
            : `Ordre ${strategy} ; chaque paiement de prêt remboursé est libéré et le paiement mensuel diminue à mesure que les prêts sont remboursés.`;
      return rollover
        ? `${base} Après la dernière dette, le paiement restant va aux placements.`
        : `${base} Après la dernière dette, le paiement restant n'est pas réinvesti.`;
    },
    startingDebt: "Dette de départ",
    debtFree: "Sans dette",
    notReached: "Non atteint",
    interestPaid: "Intérêts payés",
    minimumsBalance: "Solde aux minimums seulement",
    atPayoff: "À la date de remboursement",
    lumpSums: "Sommes forfaitaires",
    lumpSumsApplied: (amount: string) => `${amount} appliquée(s)`,
    lumpSumsUnapplied: (amount: string) => `${amount} non appliquée(s)`,
    loans: "Prêts",
    loanTableCaption:
      "Le paiement prévu, l'équivalent mensuel, la date de remboursement et les intérêts payés de chaque prêt.",
    loanTableAria: "Détail du remboursement des prêts",
    loanName: "Prêt",
    startingBalance: "Solde de départ",
    rate: "Taux",
    payment: "Paiement",
    frequencyMonthly: "mensuel",
    frequencySemiMonthly: "deux fois par mois",
    frequencyBiWeekly: "aux deux semaines",
    frequencyWeekly: "hebdomadaire",
    monthlyEquivalent: (amount: string) => `${amount}/mois`,
    termYears: (term: string) => `durée de ${term} ans`,
    termMonths: (term: string) => `durée de ${term} mois`,
    payoffDate: "Remboursement",
    strategyLabel: "Stratégie de remboursement",
    strategyAvalanche: "Avalanche",
    strategySnowball: "Boule de neige",
    viewLabel: "Vue des graphiques",
    viewTotal: "Total",
    viewByLoan: "Par prêt",
    totalSeries: "Total",
    duplicateLoanName: (name: string, index: number) => `${name} (${index})`,
    remainingTitle: "Dette restante",
    remainingDescription:
      "La trajectoire de remboursement par rapport à un scénario aux minimums seulement.",
    remainingByLoanDescription:
      "Le solde restant de chaque prêt selon la stratégie choisie, avec la ligne totale pour comparaison.",
    withTopUp: "Avec versement supplémentaire",
    minimumsOnly: "Minimums seulement",
    remainingCaption:
      "Dette restante par mois, avec et sans le versement supplémentaire.",
    remainingByLoanCaption:
      "Dette restante par prêt et par mois, avec le total.",
    interestTitle: "Intérêts cumulés",
    interestDescription:
      "Le coût de porter les soldes jusqu'à ce qu'ils atteignent zéro.",
    interestByLoanDescription:
      "Les intérêts payés par chaque prêt jusqu'au remboursement, avec le total.",
    interestLegend: "Intérêts payés",
    interestCaption: "Intérêts cumulés par mois.",
    interestByLoanCaption:
      "Intérêts cumulés par prêt et par mois, avec le total.",
    remaining: "Restant",
    interest: "Intérêts",
  },
  timelineCards: {
    cardAria: (section: string, year: number) => `${section} ${year}`,
    preRetirement: "Préretraite",
    retirement: "Retraite",
    belowTarget: (amount: string) =>
      `Sous la cible de ${amount} en dollars d'aujourd'hui`,
    oneOffExpense: (amount: string) =>
      `Dépense ponctuelle : ${amount} en dollars d'aujourd'hui`,
    showDetails: "Voir les comptes et les dettes",
    hideDetails: "Masquer les détails",
    detailToggleAria: (open: boolean, year: number) =>
      `${open ? "Masquer" : "Voir"} les comptes et les dettes pour ${year}`,
    detailAria: (year: number) => `Comptes et dettes pour ${year}`,
    detailIntro: (year: number) =>
      `Comptes, flux, impôt et dette pour ${year}.`,
    onePerYear: "Une carte par année",
    december: "Position de décembre avant la retraite.",
    retirementBegins: "La retraite commence",
    drawdownYears: "Les années de décaissement",
    drawdownIntro:
      "Soldes annuels et revenu après impôt que ces actifs soutiennent.",
  },
  printGrid: {
    timeline: "Chronologie",
    accumulation: "Préretraite — position de décembre",
    drawdown: "Décaissement à la retraite",
    shortfall:
      "† Le revenu après impôt est sous le montant cible pour l'année; l'écart est en dollars d'aujourd'hui.",
    oneOffExpense: "‡ Dépenses ponctuelles.",
  },
  migration: {
    problems: {
      notObject: "Un scénario doit être un objet JSON.",
      missingVersion:
        "Un scénario doit porter un schemaVersion entier.",
      futureVersion: (version: number, app: number) =>
        `La version de schéma ${version} du scénario est plus récente que cette application (${app}).`,
      noMigration: (version: number) =>
        `Aucune migration n'est disponible depuis la version de schéma ${version}.`,
      notAdvanced: (version: number) =>
        `La migration depuis la version ${version} n'a pas avancé la version de schéma.`,
      unreadable: "Ce scénario n'a pas pu être lu.",
    },
  },
  storage: {
    unavailable: "Le stockage du navigateur est indisponible.",
    unavailableOrFull: "Le stockage du navigateur est indisponible ou plein.",
    saveUnavailable:
      "Le stockage du navigateur est indisponible ou plein. Téléchargez le fichier JSON pour enregistrer ce plan.",
    invalidJson: "Le brouillon enregistré n'est pas un JSON valide.",
    damaged:
      "Le brouillon enregistré est endommagé ou utilise une version de stockage inconnue.",
  },
  validation: {
    invalidType: "entrez une valeur valide.",
    invalidValue: "choisissez une option valide.",
    chooseAccountType: "Choisissez un type de compte.",
    chooseDcConversion:
      "Choisissez comment la rente CD se convertit à la retraite.",
    draftNotReadable: "Le brouillon enregistré n'est pas lisible.",
    field: "Champ",
    plan: "Plan",
    problems: {
      duplicateId: (id: string) => `Identifiant en double « ${id} ».`,
      unknownOwner: (id: string) =>
        `Identifiant de personne inconnu « ${id} ».`,
      unknownContributor: (id: string) =>
        `Identifiant de personne inconnu « ${id} ».`,
      unknownSplitPerson:
        "Le fractionnement du revenu de pension doit viser deux personnes différentes.",
      survivorRequired:
        "Un plan pour deux personnes doit avoir des paramètres de survivant.",
      survivorWithoutPartner:
        "Les paramètres du survivant n'ont aucun effet sans partenaire.",
      survivorPercentReview:
        "Vérifiez la prestation de 100 % du survivant pour cette rente.",
      cppDisabilityOverlap:
        "La retraite RPC/RRQ commence à 65 ans lorsqu'une prestation d'invalidité RPC/RRQ est présente.",
      rdspBasisExceedsBalance:
        "Les cotisations comprises dans le solde de départ ne peuvent pas dépasser le solde de départ.",
      supportEndAge:
        "L'âge de fin doit être postérieur à l'âge de début.",
      rdspGrantLimit:
        "Les subventions REEI projetées dépassent le plafond viager de 70 000 $.",
      rdspBondLimit:
        "Les obligations REEI projetées dépassent le plafond viager de 20 000 $.",
      unknownAccount: (id: string) => `Identifiant de compte inconnu « ${id} ».`,
      unknownLoan: (id: string) => `Identifiant de prêt inconnu « ${id} ».`,
      rolloverLockedAccount: (name: string) =>
        `La rente CD immobilisée « ${name} » ne peut pas recevoir de réaffectation de dette.`,
      planEnd:
        "L'âge de fin du plan doit être postérieur à l'âge de début.",
      liraUnlockNoAccount:
        "Un pourcentage de déblocage du CRI n'a aucun compte CRI, FRV ou CD immobilisé auquel s'appliquer.",
      liraUnlockCap: (
        jurisdiction: string,
        percent: number,
        age: number,
      ) =>
        `${jurisdiction} permet au plus ${percent} % de déblocage à l'âge de conversion de ${age} ans.`,
      tooSmall: (minimum: string) => `doit être au moins ${minimum}.`,
      tooBig: (maximum: string) => `doit être au plus ${maximum}.`,
      formatDate: "Utilisez une date AAAA-MM-JJ.",
      formatMonth: "Utilisez un mois AAAA-MM.",
      formatTimestamp:
        "Utilisez un horodatage ISO 8601 avec un décalage.",
      unrecognizedKeys: (keys: string) => `Champs inconnus : ${keys}.`,
      unknownTransferAccount: (id: string) =>
        `Identifiant de compte de transfert inconnu « ${id} ».`,
      unknownHomeAccount: (id: string) =>
        `Identifiant de compte d'achat de propriété inconnu « ${id} ».`,
      homeAccountType: (program: string, type: string) =>
        `Un retrait ${program} doit provenir d'un compte ${type}.`,
      homeRepaymentAccount: (type: string) =>
        `Les remboursements du RAP doivent être versés dans un compte ${type}.`,
      transferDirection: (from: string, to: string) =>
        `Un transfert direct de ${from} vers ${to} n'est pas modélisé.`,
      fhsaOpenedOn: (minimum: string, age: number) =>
        minimum
          ? `Les CELIAPP sont disponibles pour les arrangements conclus après ${minimum}.`
          : `Un CELIAPP ne peut être ouvert qu'à partir de ${age} ans.`,
      hbpAge: (age: number) =>
        `Un retrait du RAP doit avoir lieu au plus tard à la fin de l'année où vous atteignez ${age} ans.`,
      rrspConversionAge: (age: number) =>
        `Un transfert REER vers CELIAPP doit avoir lieu avant l'âge de conversion du REER (${age}).`,
      homeSourceBalance: (
        account: string,
        date: string,
        requested: string,
        available: string,
      ) =>
        `Le solde de ${account} en ${date} est de ${available}, sous le montant demandé de ${requested}.`,
      fhsaAtDrawdown: (year: number) =>
        `Le CELIAPP a encore un solde au début du décaissement (${year}). Planifiez un transfert ou un retrait d'abord.`,
      fhsaAfterWithdrawal: (year: number, deadline: number) =>
        `Ce retrait CELIAPP en ${year} dépasse l'échéance de participation de ${deadline}.`,
      homeDate: (date: string) =>
        `${date} précède le début de la projection. Entrez un mois futur.`,
      homeModeConflict: (id: string) =>
        `Les événements RAP de la même participation utilisent les paramètres de ${id}.`,
      homeBeforeDrawdown: (year: number) =>
        `Les achats de propriété et les transferts doivent avoir lieu avant le début du décaissement en ${year}.`,
      homeRetired:
        "Les achats de propriété sont modélisés pendant la phase d'accumulation; ce plan est déjà à la retraite.",
      eventOutsideProjection: (date: string) =>
        `Le montant daté en ${date} est hors de la projection d'accumulation et n'est pas appliqué.`,
      lumpSumOutsideSimulation: (date: string) =>
        `La somme forfaitaire en ${date} n'est pas appliquée par la simulation de dette.`,
      expenseOutsideDrawdown: (date: string) =>
        `La dépense ponctuelle en ${date} est hors des années de décaissement et n'est pas appliquée.`,
      dcPercentWithoutEarnings:
        "Les cotisations en pourcentage nécessitent un salaire annuel.",
      loanTermTooLong:
        "La durée d'un prêt ne peut pas dépasser 360 mois.",
      loanPaymentTooLow:
        "Le paiement ne couvre pas les intérêts, donc le prêt ne sera jamais remboursé.",
    },
    fields: {
      name: "Nom du plan",
      tagline: "Sous-titre",
      birthDate: "Date de naissance",
      owner: "Titulaire",
      pensionSplit: "Fractionnement du revenu de pension",
      pensionSplitPercent: "Part du revenu de pension admissible",
      pensionSplitFrom: "Fractionnement depuis",
      pensionSplitTo: "Fractionnement vers",
      survivor: "Paramètres du survivant",
      survivorSpending: "Dépenses du survivant",
      cppSurvivor: "Pourcentage du RPC/RRQ du survivant",
      date: "Date",
      province: "Province",
      lifJurisdiction: "Juridiction du FRV",
      planStartAge: "Âge de la retraite",
      planEndAge: "Âge de fin du plan",
      rrspConversionAge: "Âge de conversion du REER",
      liraConversionAge: "Âge de conversion du CRI",
      liraUnlockPercent: "Pourcentage de déblocage du CRI",
      inflationRate: "Taux d'inflation",
      horizonLength: "Durée de projection",
      horizonUnit: "Unité de durée",
      desiredAfterTaxIncome: "Revenu après impôt souhaité",
      desiredIncomeUnit: "Unité du revenu",
      cppAt65: "RPC/RRQ à 65 ans",
      cppUnit: "Unité du montant RPC/RRQ",
      cppStartAge: "Âge de début du RPC/RRQ",
      cppDisabilityAmount: "Prestation d'invalidité RPC/RRQ",
      cppDisabilityUnit: "Unité du montant d'invalidité RPC/RRQ",
      cppDisabilityStartAge: "Âge de début de l'invalidité RPC/RRQ",
      oasAt65: "SV à 65 ans",
      oasUnit: "Unité du montant SV",
      oasStartAge: "Âge de début de la SV",
      debtStrategy: "Stratégie de dette",
      topUpAmount: "Montant du versement supplémentaire",
      topUpFrequency: "Fréquence du versement supplémentaire",
      rolloverTarget: "Cible de réaffectation",
      rolloverVehicle: "Véhicule de réaffectation",
      currency: "Devise",
    },
    account: {
      type: "Type de compte",
      name: "Nom du compte",
      vehicle: "Véhicule",
      startBalance: "Solde de départ",
      contributionAmount: "Montant de la cotisation",
      contributionFrequency: "Fréquence des cotisations",
      paymentFrequency: "Fréquence des paiements",
      employerContributionAmount: "Cotisation de l'employeur",
      pensionableEarnings: "Rémunération admissible",
      salaryFrequency: "Fréquence de paie",
      contributionBasis: "Base de cotisation",
      employeeContributionPercent: "Votre cotisation (%)",
      employerContributionPercent: "Cotisation de l'employeur (%)",
      employerCapBasis: "Base du plafond de l'employeur",
      employerAnnualCap: "Plafond annuel de l'employeur",
      employerAnnualCapPercent: "Plafond annuel de l'employeur (%)",
      conversion: "Conversion à la retraite",
      annualReturn: "Rendement annuel",
      retirement: "Intention de retraite",
      contributor: "Cotisant",
      startingContributionBasis: "Base de cotisation au départ",
      annualGrantAmount: "Subvention annuelle",
      annualBondAmount: "Obligation annuelle",
    },
    provincialSupport: {
      name: "Nom du programme",
      owner: "Titulaire",
      benefitAmount: "Montant de la prestation",
      benefitUnit: "Unité du montant de la prestation",
      startAge: "Âge de début",
      endAge: "Âge de fin",
      indexingShare: "Part d'indexation (%)",
    },
    retirementAllocation: {
      share: "Part transférée au décaissement",
      annualReturn: "Rendement après le transfert",
      vehicle: "Véhicule après le transfert",
    },
    loan: {
      name: "Nom du prêt",
      balance: "Solde",
      paymentAmount: "Montant du paiement",
      paymentFrequency: "Fréquence des paiements",
      rate: "Taux d'intérêt",
    },
    lumpSum: {
      date: "Date de la somme forfaitaire",
      amount: "Montant de la somme forfaitaire",
      target: "Cible de la somme forfaitaire",
    },
    pension: {
      name: "Nom de la rente",
      startAge: "Âge de début de la rente",
      benefitAmount: "Prestation de retraite",
      pensionUnit: "Unité du montant de la prestation",
      bridgeTo65: "Raccordement jusqu'à 65 ans",
      indexingShare: "Part d'indexation",
      survivorPercent: "Prestation du survivant",
    },
    event: {
      date: "Date de l'événement",
      amount: "Montant de l'événement",
      account: "Compte de l'événement",
    },
    expense: {
      date: "Date de la dépense",
      amount: "Montant de la dépense",
      label: "Libellé de la dépense",
    },
    transfer: {
      date: "Date du transfert",
      fromAccount: "Transfert depuis",
      toAccount: "Transfert vers",
      amount: "Montant du transfert",
    },
    homePurchase: {
      date: "Date de l'achat",
      program: "Programme",
      account: "Compte source",
      amount: "Montant du retrait",
      repaymentMode: "Mode de remboursement",
      annualAmount: "Montant annuel personnalisé",
      repaymentAccount: "Compte de remboursement",
    },
  },
  provinces: {
    AB: "Alberta",
    BC: "Colombie-Britannique",
    MB: "Manitoba",
    NB: "Nouveau-Brunswick",
    NL: "Terre-Neuve-et-Labrador",
    NS: "Nouvelle-Écosse",
    NT: "Territoires du Nord-Ouest",
    NU: "Nunavut",
    ON: "Ontario",
    PE: "Île-du-Prince-Édouard",
    QC: "Québec",
    SK: "Saskatchewan",
    YT: "Yukon",
  },
};
