/* Série 21 · composition des séances
   Moteur de règles, sans réseau ni interface : il reçoit l'historique et rend une séance au format des programmes.
   1. catalogue d'exercices (muscles, zone, fourchette de reps, consignes)
   2. charge suivante d'après la dernière note de difficulté
   3. choix des exercices, supersets, durée
   Aucune donnée perso ici : les contraintes viennent de profil.json, dans le dépôt privé. */
var Coach = (function () {
  var DAY = 86400000;
  var ZONES = ["Cardio", "Machines", "Poulies", "Salle privée"];

  // ---- catalogue ----
  // pas : machine = 5 kg, poulie = 2,5 kg, kb / hal = poids disponibles ; dos = charge le bas du dos ; big = gros exercice ; core = gainage
  var CAT = [];
  function X(id, name, zone, kind, fam, p, s, o, how) {
    var e = { id: id, name: name, zone: ZONES[zone], kind: kind, fam: fam, p: p ? p.split(" ") : [], s: s ? s.split(" ") : [], unit: "s",
      lo: kind === "time" ? 30 : 10, hi: kind === "time" ? 60 : 12, sets: 3, rest: zone === 1 ? 90 : 60, pas: zone === 1 ? "machine" : zone === 2 ? "poulie" : "hal" };
    Object.keys(o || {}).forEach(function (k) { e[k] = o[k]; });
    if (how) e.how = { pos: how[0], mvt: how[1], ok: how[2], ko: how[3], tips: how[4] };
    if (/^(tirV|tirH|tirB|tract|rowh|sdt|rdl|bic|curlh|mart|cordm)$/.test(id)) e.grip = 1;
    CAT.push(e);
  }
  // cardio
  var CK = ["Douleur au genou ou au dos.", "Souffle trop court pour parler."], CT = ["Échauffement : garde les jambes fraîches pour la suite."];
  X("elli", "Cardio elliptique", 0, "time", "cardio", "quads fessiers", "mollets ischios", { unit: "min", lo: 6, hi: 10, sets: 1, rest: 0, cardio: 1, aka: ["Elliptique"] },
    [["Debout droit sur les pédales, mains sur les poignées mobiles, épaules basses."], ["Mouvement fluide et régulier, pousse dans les talons.", "Allure où tu tiens une phrase sans souffler."], ["Cuisses et fessiers qui chauffent."], CK, CT]);
  X("esca", "Cardio escalier", 0, "time", "cardio", "quads fessiers", "mollets ischios", { unit: "min", lo: 6, hi: 10, sets: 1, rest: 0, cardio: 1, aka: ["Escalier"] },
    [["Debout droit, mains posées sur les barres sans t'y suspendre."], ["Pose tout le pied sur la marche.", "Allure où tu tiens une phrase sans souffler."], ["Cuisses et fessiers qui chauffent."], CK, CT]);
  X("velo", "Vélo", 0, "time", "cardio", "quads", "mollets fessiers", { unit: "min", lo: 6, hi: 10, sets: 1, rest: 0, cardio: 1, aka: ["Cardio vélo"] },
    [["Selle réglée : jambe presque tendue en bas, dos long."], ["Cadence régulière, résistance légère à moyenne."], ["Cuisses qui chauffent."], CK, CT]);
  X("tapis", "Tapis", 0, "time", "cardio", "quads mollets", "fessiers ischios", { unit: "min", lo: 6, hi: 10, sets: 1, rest: 0, cardio: 1, aka: ["Marche tapis"] },
    [["Debout droit, regard devant, sans te tenir aux barres."], ["Marche rapide, légère pente si tu veux plus d'intensité."], ["Mollets et cuisses qui chauffent."], CK, CT]);
  // machines
  X("chest", "Développé machine pectoraux", 1, "kg", "pecs-pousse", "pecs", "delt_ant triceps", { big: 1, aka: ["Chest press", "Développé machine"] },
    [["Assis, dos plaqué au dossier, poignées à hauteur de poitrine.", "Omoplates serrées vers l'arrière, pieds à plat."], ["Pousse sans verrouiller les coudes.", "Reviens en 3 s, sans décoller le dos du dossier."], ["Pectoraux, un peu l'avant des épaules et les triceps."], ["Épaules qui montent vers les oreilles.", "Douleur à l'avant de l'épaule.", "Dos qui se cambre."], ["Coudes à 45° du buste, pas à l'horizontale."]]);
  X("shp", "Développé épaules machine", 1, "kg", "epaules-pousse", "delt_ant", "triceps trapezes", { big: 1, lo: 8 },
    [["Assis, dos au dossier, poignées à hauteur des épaules.", "Épaules basses, loin des oreilles."], ["Pousse vers le haut sans cambrer le bas du dos.", "Redescends en 3 s jusqu'à hauteur des oreilles."], ["Avant et côté des épaules, un peu les triceps."], ["Trapèzes qui montent.", "Bas du dos qui se creuse.", "Pincement dans l'épaule."], ["Arrête au moindre pincement."]]);
  X("tirH", "Tirage horizontal", 1, "kg", "dos-horizontal", "dorsaux", "trapezes delt_post biceps", { big: 1 },
    [["Assis, poitrine contre l'appui, pieds calés.", "Bras tendus, épaules basses, dos plat."], ["Tire les poignées vers le ventre en serrant les omoplates.", "Reviens bras tendus en 3 s, sans arrondir le dos."], ["Milieu du dos et omoplates."], ["Trapèzes qui montent.", "Bas du dos qui se creuse ou s'arrondit."], ["Coudes près du corps."]]);
  X("presse", "Presse à cuisses", 1, "kg", "jambes-pousse", "quads fessiers", "ischios mollets", { big: 1 },
    [["Assis, dos et fessiers bien plaqués, pieds largeur d'épaules à mi-hauteur.", "Genoux dans l'axe des pieds."], ["Pousse dans les talons sans verrouiller les genoux.", "Redescends en 3 s jusqu'à environ 90°, sans décoller le bassin."], ["Devant des cuisses et fessiers."], ["Bassin qui décolle et dos qui s'arrondit.", "Genoux qui rentrent.", "Douleur au genou ou picotements dans une jambe."], ["Si le bassin décolle avant 90°, réduis l'amplitude."]]);
  X("curl", "Leg curl assis", 1, "kg", "ischios-curl", "ischios", "mollets", { rest: 75, aka: ["Leg curl"] },
    [["Assis, dos au dossier, rouleau juste au-dessus des talons, genoux alignés avec l'axe de la machine."], ["Ramène les talons vers les fessiers sans décoller les cuisses.", "Reviens en 3 s sans laisser retomber la charge."], ["Arrière des cuisses."], ["Crampe : baisse la charge.", "Bassin qui se soulève.", "Picotements dans une jambe."], ["Pas d'à-coups."]]);
  X("legext", "Leg extension", 1, "kg", "quads-iso", "quads", "", { rest: 75 },
    [["Assis, dos au dossier, genoux alignés avec l'axe, rouleau au-dessus des pieds."], ["Tends les jambes sans claquer en haut.", "Redescends en 3 s."], ["Devant des cuisses."], ["Douleur sous la rotule.", "Bassin qui se décolle."], ["Charge modérée, mouvement contrôlé."]]);
  X("abduc", "Abducteurs machine", 1, "kg", "abducteurs", "abducteurs", "fessiers", { rest: 60, hi: 15, lo: 12 },
    [["Assis, dos plaqué, coussins à l'extérieur des genoux."], ["Écarte les genoux, tiens 1 s, reviens en 3 s."], ["Côté des fessiers."], ["Dos qui se cambre.", "Élan."], ["Bassin immobile."]]);
  X("adduc", "Adducteurs machine", 1, "kg", "adducteurs", "adducteurs", "", { rest: 60, hi: 15, lo: 12 },
    [["Assis, dos plaqué, coussins à l'intérieur des genoux.", "Écart de départ confortable."], ["Serre les genoux, tiens 1 s, reviens en 3 s."], ["Intérieur des cuisses."], ["Tiraillement à l'aine.", "Élan."], ["N'ouvre pas au maximum."]]);
  X("moll", "Mollets machine", 1, "kg", "mollets", "mollets", "", { rest: 60, hi: 15, lo: 12 },
    [["Avant des pieds sur l'appui, talons dans le vide, genoux souples."], ["Monte sur la pointe, tiens 1 s, redescends en 3 s."], ["Mollets."], ["Rebond en bas.", "Chevilles qui partent vers l'extérieur."], ["Amplitude complète avant la charge."]]);
  X("lomb", "Banc lombaire (extensions)", 1, "bw", "lombaires", "lombaires", "fessiers ischios", { rest: 75, lo: 8, hi: 12, dos: 1 },
    [["Appui juste sous le pli de la hanche.", "Chevilles calées, bras croisés, dos plat."], ["Descends en 3 s en pliant aux hanches, dos plat.", "Remonte en serrant les fesses jusqu'à l'alignement, jamais au-delà."], ["Fessiers, arrière des cuisses et bas du dos."], ["Dos qui s'arrondit en bas ou se cambre en haut.", "Tiraillement ou fourmillement dans une jambe : tu arrêtes."], ["Pas d'élan."]]);
  // poulies
  X("tirV", "Tirage vertical prise neutre", 2, "kg", "dos-vertical", "dorsaux", "biceps trapezes delt_post", { big: 1, rest: 90, aka: ["Tirage vertical"] },
    [["Assis, cuisses sous les coussins, paumes face à face.", "Buste légèrement incliné, poitrine sortie."], ["Tire vers le haut de la poitrine en abaissant les coudes.", "Remonte bras presque tendus en 3 s."], ["Grands dorsaux, sous les aisselles."], ["Trapèzes ou nuque qui prennent le relais.", "Bas du dos qui se cambre.", "Élan avec le buste."], ["Pense à glisser les coudes dans les poches."]]);
  X("bic", "Biceps poulie basse", 2, "kg", "biceps", "biceps", "avantbras", {},
    [["Debout, un pas en arrière, barre ou corde.", "Coudes collés au corps."], ["Monte les mains vers les épaules sans bouger les coudes.", "Redescends en 3 s, bras presque tendus."], ["Devant du bras."], ["Buste qui se balance.", "Coudes qui avancent."], ["Si tu triches avec le dos, baisse la charge."]]);
  X("tri", "Extension triceps poulie haute", 2, "kg", "triceps", "triceps", "", { rest: 75, aka: ["triExt"] },
    [["Debout face à la poulie, corde ou barre.", "Coudes collés aux côtes."], ["Tends les bras vers le bas sans bouger les coudes.", "Remonte en 3 s jusqu'à 90°."], ["Arrière du bras."], ["Épaules qui montent.", "Coudes qui s'écartent."], ["Finis la série sans te balancer."]]);
  X("face", "Face pull (corde)", 2, "kg", "arriere-epaule", "delt_post", "trapezes dorsaux", { hi: 15, lo: 12, aka: ["Face pull (poulie, corde)"] },
    [["Poulie haute, corde, prise pouces vers toi.", "Un pas en arrière, genoux souples."], ["Tire la corde vers le visage en écartant les mains.", "Coudes hauts, omoplates serrées en fin de course."], ["Arrière des épaules et entre les omoplates."], ["Trapèzes qui montent.", "Bas du dos qui se creuse."], ["Pause 1 s en fin de course."]]);
  X("rotx", "Rotation externe poulie", 2, "kg", "coiffe", "delt_post", "trapezes", { sets: 2, side: "par bras" },
    [["Poulie à hauteur du coude, debout de profil, coude au flanc plié à 90°."], ["Écarte l'avant-bras sans décoller le coude.", "Reviens en 3 s, puis change de bras."], ["Arrière de l'épaule."], ["Épaule qui monte.", "Coude qui se décolle.", "Douleur devant l'épaule."], ["Charge minimale."]]);
  X("fly", "Écartés poulie vis-à-vis", 2, "kg", "pecs-iso", "pecs", "delt_ant", {},
    [["Une poignée dans chaque main, un pas en avant, genoux souples.", "Coudes très légèrement fléchis."], ["Ramène les mains devant la poitrine en arc de cercle.", "Reviens en 3 s, sans dépasser la ligne des épaules."], ["Pectoraux, au centre."], ["Épaules qui partent en avant.", "Douleur à l'avant de l'épaule."], ["Exercice de contrôle, pas de force."]]);
  X("pallof", "Pallof press (gainage poulie)", 2, "kg", "core-rotation", "obliques abdos", "", { core: 1, side: "par côté" },
    [["Poulie à hauteur de poitrine, debout de profil, câble tendu.", "Poignée à deux mains contre le sternum."], ["Tends les bras devant toi et tiens 2 s sans laisser le buste tourner.", "Ramène lentement, puis change de côté."], ["Obliques et ventre qui résistent à la rotation."], ["Buste qui tourne vers la poulie.", "Bas du dos qui se cambre."], ["Souffle en tendant les bras."]]);
  // salle privée
  X("goblet", "Squat goblet kettlebell", 3, "kg", "jambes-pousse", "quads fessiers", "abdos", { big: 1, pas: "kb", rest: 75, aka: ["Squat goblet"] },
    [["Kettlebell contre la poitrine, coudes collés.", "Pieds un peu plus larges que les épaules."], ["Descends en poussant les genoux vers l'extérieur, dos droit.", "Remonte en poussant dans les talons."], ["Cuisses et fessiers."], ["Talons qui décollent.", "Genoux qui rentrent.", "Dos qui s'arrondit."], ["Descends jusqu'où ton dos reste droit."]]);
  X("sdt", "Soulevé de terre kettlebell", 3, "kg", "charniere", "fessiers ischios", "lombaires", { big: 1, pas: "kb", rest: 75, dos: 1 },
    [["Kettlebell entre les pieds, pieds largeur de hanches.", "Dos plat, poitrine ouverte."], ["Pousse les hanches vers l'arrière, dos plat.", "Remonte en poussant les hanches vers l'avant."], ["Fessiers et arrière des cuisses."], ["Dos qui s'arrondit.", "Douleur dans le bas du dos.", "Picotements dans une jambe : tu arrêtes."], ["Les genoux bougent peu."]]);
  X("rdl", "Soulevé de terre roumain kettlebell", 3, "kg", "charniere", "ischios fessiers", "lombaires", { big: 1, pas: "kb", rest: 75, dos: 1 },
    [["Debout, kettlebell à deux mains devant les cuisses.", "Genoux légèrement fléchis, dos neutre."], ["Recule les hanches et descends la charge le long des jambes en 3 s.", "Arrête juste sous le genou, remonte en serrant les fessiers."], ["Arrière des cuisses qui s'allonge, puis fessiers."], ["Dos qui s'arrondit.", "Fourmillements ou tiraillement sous le genou : tu arrêtes."], ["Descends jusqu'où ton dos reste neutre."]]);
  X("fente", "Fentes arrière", 3, "bw", "fente", "quads fessiers", "ischios mollets", { big: 1, lo: 8, side: "par jambe" },
    [["Debout, pieds largeur de hanches, un appui à portée de main."], ["Recule une jambe et descends jusqu'à environ 90°.", "Remonte en poussant dans le talon avant."], ["Cuisse et fessier de la jambe avant."], ["Genou avant qui rentre.", "Buste qui bascule.", "Picotements dans une jambe."], ["Pas trop long."]]);
  X("step", "Step-up", 3, "bw", "fente", "quads fessiers", "mollets", { big: 1, lo: 8, side: "par jambe" },
    [["Face à une marche stable, un pied entier dessus."], ["Monte en poussant dans le talon, sans élan de la jambe arrière.", "Redescends en 3 s."], ["Cuisse et fessier de la jambe qui monte."], ["Genou qui rentre.", "Douleur au genou."], ["Marche plus basse si le genou gêne."]]);
  X("pont", "Pont fessier", 3, "bw", "pont", "fessiers", "ischios lombaires", { hi: 15, aka: ["Pont fessier lesté"] },
    [["Sur le dos, genoux pliés, pieds à plat proches des fesses."], ["Pousse dans les talons et monte le bassin jusqu'à l'alignement.", "Pause 2 s en serrant les fesses, redescends lentement."], ["Les fessiers, un peu l'arrière des cuisses."], ["Le bas du dos qui travaille à la place des fesses.", "Crampe à l'arrière de la cuisse."], ["Rentre légèrement le ventre avant de monter."]]);
  X("pontu", "Pont fessier unilatéral", 3, "bw", "pont", "fessiers", "ischios", { lo: 6, hi: 10, side: "par jambe" },
    [["Sur le dos, un pied au sol, l'autre jambe tendue ou genou vers toi."], ["Monte le bassin sans qu'il tourne.", "Pause 2 s, redescends lentement."], ["Fessier de la jambe d'appui."], ["Bassin qui bascule.", "Bas du dos qui se cambre."], ["Reviens à deux jambes si le bassin tourne."]]);
  X("abdel", "Abduction élastique", 3, "bw", "abducteurs", "abducteurs", "fessiers", { sets: 2, hi: 15, side: "par jambe" },
    [["Élastique au-dessus des genoux, debout avec un appui, ou sur le côté."], ["Écarte la jambe sans pencher le buste, reviens en 3 s."], ["Côté du fessier."], ["Buste qui se penche.", "Pied qui s'ouvre vers l'extérieur."], ["Amplitude courte et propre."]]);
  X("mollb", "Mollets debout", 3, "bw", "mollets", "mollets", "", { hi: 20, lo: 12, aka: ["Mollets au poids du corps"] },
    [["Avant des pieds sur une marche, une main sur un appui."], ["Monte sur la pointe, tiens 1 s, redescends en 3 s sous la marche."], ["Mollets."], ["Rebond en bas."], ["Trop facile : une jambe à la fois."]]);
  X("pomp", "Pompes inclinées (mains sur banc)", 3, "bw", "pecs-pousse", "pecs", "delt_ant triceps abdos", { big: 1, lo: 6, hi: 15, rest: 75 },
    [["Mains sur un banc, corps en ligne, ventre rentré."], ["Descends la poitrine vers le banc, coudes à 45°.", "Remonte sans cambrer."], ["Pectoraux, avant des épaules, triceps."], ["Bas du dos qui se creuse.", "Douleur au poignet."], ["Trop dur : banc plus haut. Trop facile : banc plus bas."]]);
  X("dch", "Développé couché haltères", 3, "kg", "pecs-pousse", "pecs", "delt_ant triceps", { big: 1, rest: 90 },
    [["Sur le banc, pieds à plat, omoplates serrées."], ["Pousse les haltères au-dessus de la poitrine.", "Redescends en 3 s, coudes à 45°."], ["Pectoraux."], ["Bas du dos qui se cambre.", "Douleur à l'avant de l'épaule."], ["Prends les haltères sur les cuisses avant de t'allonger."]]);
  X("rowh", "Rowing haltère unilatéral", 3, "kg", "dos-horizontal", "dorsaux", "trapezes delt_post biceps", { big: 1, rest: 75, side: "par bras" },
    [["Une main et un genou sur le banc, dos plat, haltère bras tendu."], ["Tire le coude vers la hanche.", "Redescends en 3 s sans tourner le buste."], ["Côté du dos."], ["Buste qui tourne.", "Dos qui s'arrondit."], ["La main d'appui porte le buste, pas le bas du dos."]]);
  X("lev", "Élévations latérales haltères", 3, "kg", "epaules-iso", "delt_ant", "trapezes", { hi: 15 },
    [["Debout, haltères légers, genoux souples, épaules basses."], ["Monte les bras sur les côtés jusqu'à hauteur d'épaules.", "Redescends en 3 s sans balancer."], ["Côté des épaules."], ["Trapèzes qui prennent le relais.", "Élan avec le dos."], ["C'est la qualité qui compte, pas le poids."]]);
  X("ois", "Oiseau haltères (buste en appui)", 3, "kg", "arriere-epaule", "delt_post", "trapezes", { hi: 15, aka: ["Oiseau haltères"] },
    [["Poitrine en appui sur un banc incliné, haltères légers."], ["Écarte les bras jusqu'à hauteur d'épaules, coudes souples.", "Redescends en 3 s."], ["Arrière des épaules."], ["Trapèzes qui montent.", "Élan."], ["Garde la poitrine sur le banc : ça décharge le bas du dos."]]);
  X("curlh", "Curl haltères", 3, "kg", "biceps", "biceps", "avantbras", {},
    [["Debout ou assis, coudes au corps."], ["Monte sans bouger les coudes, redescends en 3 s."], ["Devant du bras."], ["Buste qui se balance."], ["Un bras après l'autre si tu triches."]]);
  X("mart", "Curl marteau", 3, "kg", "marteau", "biceps avantbras", "", {},
    [["Debout ou assis, paumes face à face, coudes au corps."], ["Monte sans bouger les coudes, redescends en 3 s."], ["Côté du bras et avant-bras."], ["Buste qui se balance."], ["Poignets droits."]]);
  X("planche", "Gainage planche", 3, "time", "core-face", "abdos", "lombaires delt_ant", { core: 1, sets: 2 },
    [["Avant-bras au sol, coudes sous les épaules, corps en ligne."], ["Tiens sans que le bassin monte ou tombe."], ["Ventre, fessiers et épaules."], ["Bas du dos qui se creuse.", "Douleur à l'épaule."], ["Tire les coudes vers les pieds sans les bouger.", "Si le dos creuse avant la fin, arrête la série."]]);
  X("lat", "Gainage latéral", 3, "time", "core-cote", "obliques", "abdos abducteurs", { core: 1, sets: 2, lo: 20, hi: 45, side: "par côté" },
    [["Sur le côté, coude sous l'épaule, jambes tendues ou genoux au sol."], ["Soulève le bassin pour faire une ligne droite.", "Tiens, puis change de côté."], ["Les côtés du ventre."], ["Douleur dans l'épaule.", "Bassin qui tombe."], ["Trop dur : genoux au sol."]]);
  X("bird", "Bird-dog", 3, "bw", "core-dos", "lombaires fessiers", "abdos delt_post", { core: 1, lo: 6, hi: 10, side: "par côté" },
    [["À quatre pattes, mains sous les épaules, dos neutre."], ["Tends un bras et la jambe opposée, tiens 5 s.", "Reviens lentement, puis change de côté."], ["Bas du dos, fessiers et abdos qui stabilisent."], ["Bas du dos qui se creuse.", "Bassin qui tourne."], ["Jambe à hauteur du bassin, pas plus haut."]]);
  X("dead", "Dead bug", 3, "bw", "core-sol", "abdos", "obliques", { core: 1, lo: 8, side: "par côté" },
    [["Sur le dos, bras vers le plafond, hanches et genoux à 90°.", "Bas du dos en contact avec le sol."], ["Descends un bras et tends la jambe opposée en soufflant.", "Reviens, puis change de côté."], ["Abdos profonds."], ["Bas du dos qui décolle du sol."], ["Si le dos décolle, garde le genou plié."]]);
  X("curlup", "Curl-up McGill (abdos)", 3, "bw", "core-sol", "abdos", "obliques", { core: 1, lo: 8 },
    [["Sur le dos, une jambe pliée, l'autre tendue.", "Mains à plat sous le creux du bas du dos."], ["Décolle la tête et les épaules de quelques centimètres.", "Tiens 5 s en respirant, redescends lentement."], ["Le devant du ventre."], ["Bas du dos qui s'écrase sur les mains.", "Nuque qui tire."], ["Tête et buste montent d'un bloc."]]);
  // ---- autres exercices, à découvrir ----
  X("curla", "Leg curl allongé", 1, "kg", "ischios-curl", "ischios", "mollets", { rest: 75 },
    [["À plat ventre, genoux juste au bord du banc, rouleau au-dessus des talons."], ["Ramène les talons vers les fessiers, bassin collé au banc.", "Reviens en 3 s."], ["Arrière des cuisses."], ["Bassin qui se soulève et dos qui se cambre.", "Crampe."], ["Charge plus légère qu'au leg curl assis."]]);
  X("butter", "Butterfly (pec deck)", 1, "kg", "pecs-iso", "pecs", "delt_ant", { rest: 60 },
    [["Assis, dos plaqué, coudes à hauteur de poitrine."], ["Rapproche les bras devant toi, tiens 1 s.", "Reviens en 3 s, sans dépasser la ligne des épaules."], ["Pectoraux, au centre."], ["Épaules qui partent en avant.", "Pincement devant l'épaule."], ["Règle l'ouverture de départ court."]]);
  X("oism", "Oiseau machine", 1, "kg", "arriere-epaule", "delt_post", "trapezes", { rest: 60, hi: 15, lo: 12 },
    [["Face au dossier, poitrine en appui, bras à hauteur d'épaules."], ["Écarte les bras vers l'arrière, tiens 1 s, reviens en 3 s."], ["Arrière des épaules."], ["Trapèzes qui montent.", "Poitrine qui décolle."], ["Charge légère."]]);
  X("inclm", "Développé incliné machine", 1, "kg", "pecs-pousse", "pecs delt_ant", "triceps", { big: 1, lo: 8 },
    [["Assis, dos plaqué, poignées à hauteur du haut de la poitrine."], ["Pousse vers le haut et l'avant sans verrouiller les coudes.", "Reviens en 3 s."], ["Haut des pectoraux et avant des épaules."], ["Épaules qui montent.", "Dos qui se cambre."], ["Charge plus légère qu'au développé classique."]]);
  X("tract", "Tractions assistées", 1, "bw", "dos-vertical", "dorsaux", "biceps trapezes", { big: 1, lo: 6, hi: 12, rest: 90 },
    [["Genoux sur le plateau, mains un peu plus larges que les épaules."], ["Tire la poitrine vers la barre en abaissant les coudes.", "Redescends en 3 s."], ["Grands dorsaux."], ["Élan.", "Épaules collées aux oreilles en bas."], ["Plus l'aide est lourde, plus c'est facile."]]);
  X("fessm", "Fessiers machine (kickback)", 1, "kg", "fessiers-iso", "fessiers", "ischios", { rest: 60, hi: 15, side: "par jambe" },
    [["Buste en appui, un pied sur la plateforme, dos neutre."], ["Pousse le talon vers l'arrière sans cambrer.", "Reviens en 3 s."], ["Fessier de la jambe qui pousse."], ["Bas du dos qui se creuse."], ["Arrête la poussée avant que le bassin bascule."]]);
  X("tirB", "Tirage assis poulie basse", 2, "kg", "dos-horizontal", "dorsaux", "trapezes delt_post biceps", { big: 1, rest: 90 },
    [["Assis, genoux souples, buste droit, poignée serrée."], ["Tire vers le nombril en serrant les omoplates.", "Reviens bras tendus en 3 s, buste immobile."], ["Milieu du dos."], ["Dos qui s'arrondit au retour.", "Buste qui se balance."], ["Sans appui sous la poitrine, charge moins lourde qu'au tirage horizontal."]]);
  X("pullo", "Pull-over poulie bras tendus", 2, "kg", "dorsaux-iso", "dorsaux", "triceps abdos", { hi: 15 },
    [["Debout face à la poulie haute, barre ou corde, buste légèrement penché, dos plat."], ["Amène la barre aux cuisses, bras presque tendus.", "Remonte en 3 s jusqu'à hauteur du visage."], ["Grands dorsaux, sous les aisselles."], ["Coudes qui se plient.", "Bas du dos qui se cambre."], ["Ventre serré du début à la fin."]]);
  X("levp", "Élévation latérale poulie", 2, "kg", "epaules-iso", "delt_ant", "trapezes", { hi: 15, side: "par bras" },
    [["Poulie basse, debout de profil, poignée dans la main opposée à la poulie."], ["Monte le bras sur le côté jusqu'à hauteur d'épaule.", "Redescends en 3 s."], ["Côté de l'épaule."], ["Trapèze qui monte.", "Buste qui se penche."], ["Commence au plus léger."]]);
  X("kickp", "Kickback fessier poulie", 2, "kg", "fessiers-iso", "fessiers", "ischios", { hi: 15, side: "par jambe" },
    [["Sangle à la cheville, face à la poulie, mains en appui."], ["Tends la jambe vers l'arrière sans cambrer, tiens 1 s.", "Reviens en 3 s."], ["Fessier."], ["Bas du dos qui se creuse."], ["Petite amplitude, bassin immobile."]]);
  X("cordm", "Curl marteau corde poulie", 2, "kg", "marteau", "biceps avantbras", "", {},
    [["Poulie basse, corde, paumes face à face, coudes au corps."], ["Monte sans bouger les coudes, redescends en 3 s."], ["Côté du bras et avant-bras."], ["Buste qui se balance."], ["Écarte la corde en haut."]]);
  X("hipth", "Hip thrust (épaules sur banc)", 3, "bw", "pont", "fessiers", "ischios", { hi: 15 },
    [["Haut du dos en appui sur un banc, pieds à plat, tibias verticaux en haut."], ["Monte le bassin jusqu'à l'alignement, tiens 2 s.", "Redescends en 3 s."], ["Fessiers."], ["Bas du dos qui se cambre en haut."], ["Menton rentré, regard devant."]]);
  X("chaise", "Chaise contre le mur", 3, "time", "quads-iso", "quads", "fessiers", { lo: 20, hi: 60, sets: 3 },
    [["Dos plaqué au mur, cuisses proches de l'horizontale, pieds sous les genoux."], ["Tiens la position en respirant."], ["Cuisses qui chauffent."], ["Douleur au genou : remonte un peu.", "Souffle bloqué."], ["Plus haut = plus facile."]]);
  X("dinc", "Développé incliné haltères", 3, "kg", "pecs-pousse", "pecs delt_ant", "triceps", { big: 1, rest: 90, lo: 8 },
    [["Banc incliné à environ 30°, omoplates serrées, pieds à plat."], ["Pousse les haltères au-dessus du haut de la poitrine.", "Redescends en 3 s."], ["Haut des pectoraux."], ["Dos qui se cambre.", "Pincement à l'épaule."], ["Plus léger qu'au couché."]]);
  X("dep", "Développé épaules haltères assis", 3, "kg", "epaules-pousse", "delt_ant", "triceps trapezes", { big: 1, rest: 90, lo: 8 },
    [["Assis, dos appuyé au dossier, haltères à hauteur des oreilles."], ["Pousse vers le haut sans cambrer.", "Redescends en 3 s."], ["Épaules."], ["Bas du dos qui se creuse.", "Pincement dans l'épaule."], ["Garde le dos sur le dossier."]]);
  X("trih", "Extension triceps haltère", 3, "kg", "triceps-allonge", "triceps", "", {},
    [["Allongé sur un banc, haltères bras tendus au-dessus de la poitrine."], ["Plie les coudes jusqu'à amener les haltères près des tempes.", "Remonte sans écarter les coudes."], ["Arrière du bras."], ["Douleur au coude.", "Coudes qui s'écartent."], ["Haltères légers."]]);
  X("pompsol", "Pompes", 3, "bw", "pecs-pousse", "pecs", "delt_ant triceps abdos", { big: 1, lo: 6, hi: 15, rest: 75 },
    [["Mains au sol sous les épaules, corps en ligne, ventre rentré."], ["Descends la poitrine près du sol, coudes à 45°.", "Remonte sans cambrer."], ["Pectoraux, épaules, triceps."], ["Bas du dos qui se creuse."], ["Passe aux pompes inclinées si la ligne se casse."]]);
  X("marchel", "Marche latérale élastique", 3, "bw", "abducteurs", "abducteurs", "fessiers quads", { sets: 2, lo: 10, hi: 20, side: "pas par côté" },
    [["Élastique au-dessus des genoux, genoux souples, dos droit."], ["Fais des pas de côté en gardant l'élastique tendu."], ["Côté des fessiers."], ["Genoux qui rentrent.", "Pieds qui se rejoignent."], ["Petits pas contrôlés."]]);
  X("pullap", "Écartés élastique (band pull-apart)", 3, "bw", "arriere-epaule", "delt_post", "trapezes", { lo: 12, hi: 20 },
    [["Debout, élastique tenu bras tendus à hauteur d'épaules."], ["Écarte les bras jusqu'à toucher la poitrine, reviens en 3 s."], ["Entre les omoplates et arrière des épaules."], ["Trapèzes qui montent."], ["Bon exercice de posture après une journée penché."]]);
  X("ferm", "Marche du fermier (kettlebell)", 3, "time", "portage", "trapezes avantbras", "abdos obliques", { lo: 20, hi: 45, sets: 3, rest: 75, grip: 1 },
    [["Une charge dans chaque main, debout, épaules basses, ventre serré."], ["Marche à petits pas réguliers, buste immobile."], ["Avant-bras, haut du dos et ventre."], ["Buste qui se penche.", "Bas du dos qui tire."], ["Il faut de la place : plutôt en heures creuses.", "Prends et repose les charges dos plat, genoux pliés."]]);
  X("valise", "Maintien valise (kettlebell d'un côté)", 3, "time", "core-cote", "obliques", "avantbras abdos", { core: 1, sets: 2, lo: 20, hi: 45, side: "par côté", grip: 1 },
    [["Debout, une kettlebell dans une seule main, pieds largeur de hanches."], ["Tiens le buste parfaitement droit, puis change de côté."], ["Côté du ventre opposé à la charge."], ["Buste qui penche.", "Épaule qui descend."], ["Commence léger, 8 à 10 kg."]]);
  X("tapep", "Planche touches d'épaule", 3, "bw", "core-face", "abdos obliques", "delt_ant", { core: 1, sets: 2, lo: 8, hi: 16, side: "par côté" },
    [["Planche bras tendus, pieds écartés, mains sous les épaules."], ["Touche l'épaule opposée sans que le bassin tourne."], ["Ventre qui résiste à la rotation."], ["Bassin qui se balance.", "Bas du dos qui se creuse."], ["Écarte plus les pieds pour simplifier."]]);
  X("corde", "Corde ondulatoire", 3, "time", "souffle", "delt_ant", "abdos avantbras", { lo: 20, hi: 40, sets: 2, rest: 60, grip: 1 },
    [["Debout, genoux fléchis, dos plat, une extrémité dans chaque main."], ["Alterne des vagues rapides et régulières."], ["Épaules et souffle."], ["Dos qui s'arrondit.", "Tête qui tourne : tu arrêtes."], ["Placé en fin de séance, avant le gainage."]]);
  // fin de séance
  X("mck", "McKenzie", 3, "bw", "fin", "lombaires", "", { sets: 1, lo: 30, hi: 30, rest: 0, fin: 1 },
    [["Sur le ventre, mains à plat sous les épaules."], ["Tends les bras pour soulever le buste, bassin et jambes détendus au sol.", "Redescends doucement."], ["Un étirement doux dans le bas du dos."], ["Une douleur qui descend dans la jambe ou s'aggrave : tu arrêtes."], ["Expire en montant."]]);
  X("mob", "Étirements dos et ischios", 3, "time", "fin", "dorsaux ischios", "lombaires fessiers", { unit: "min", sets: 1, lo: 5, hi: 10, rest: 0, fin: 1, aka: ["Mobilité et étirements"] },
    [["Chat-vache : à quatre pattes.", "Sphinx : sur le ventre, sur les avant-bras.", "Grand dorsal : mains sur un support, fesses en arrière.", "Fléchisseurs de hanche : un genou au sol.", "Ischios : sur le dos, mains derrière la cuisse."], ["Chat-vache : 8 reps lentes.", "Sphinx : 3 × 20 s.", "Grand dorsal : 2 × 30 s.", "Fléchisseurs de hanche : 2 × 30 s par côté.", "Ischios : 2 × 30 s par côté, genou un peu fléchi."], ["Un étirement doux qui se relâche."], ["Picotements : tu relâches.", "Debout, dos rond, mains vers les pieds : à éviter."], ["Respire lentement, pas d'à-coups."]]);

  // ---- noms : même exercice malgré accents, majuscules ou précision entre parenthèses ----
  function exKey(n) {
    return String(n).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/^\s*cardio\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  var custom = [], byId = {}, byKey = {};
  function index() {
    byId = {}; byKey = {};
    CAT.concat(custom).forEach(function (e) {
      byId[e.id] = e; [e.name].concat(e.aka || []).forEach(function (n) { var k = exKey(n); if (k && !byKey[k]) byKey[k] = e; });
    });
    byId.cardio = byId.elli; // identifiant historique de l'elliptique dans les programmes
  }
  index();
  function list() { return CAT.concat(custom); }
  function find(name, id) { return byKey[exKey(name || "")] || (id && id !== "cardio" && byId[id]) || null; }
  function get(id) { return byId[id] || null; }

  // ---- exercices créés dans l'appli (exercices.json) ----
  function int(x, a, b, d) { var n = parseInt(x, 10); return isNaN(n) ? d : Math.min(b, Math.max(a, n)); }
  function cleanCustom(x) {
    if (!x || !x.id || !x.name) return null;
    var kind = ["kg", "bw", "time"].indexOf(x.kind) >= 0 ? x.kind : "kg", z = ZONES.indexOf(x.zone) >= 1 ? x.zone : ZONES[3], lo = int(x.lo, 1, 600, kind === "time" ? 30 : 10);
    var arr = function (a) { return Array.isArray(a) ? a.map(String) : []; };
    return { id: String(x.id), name: String(x.name).slice(0, 60), zone: z, kind: kind, unit: "s", fam: "perso-" + x.id, p: arr(x.p), s: arr(x.s), lo: lo, hi: Math.max(lo, int(x.hi, 1, 600, lo)),
      sets: int(x.sets, 1, 6, 3), rest: int(x.rest, 0, 600, 60), kg0: +x.kg0 > 0 ? +x.kg0 : null, dos: x.dos ? 1 : 0, core: x.core ? 1 : 0, t: +x.t || 0,
      pas: z === ZONES[1] ? "machine" : z === ZONES[2] ? "poulie" : "hal", txt: String(x.txt || "").slice(0, 600), perso: 1,
      how: x.txt ? { pos: [], mvt: String(x.txt).split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean), ok: [], ko: [], tips: [] } : null };
  }
  function setCustom(a) { custom = (Array.isArray(a) ? a : []).map(cleanCustom).filter(Boolean); index(); return custom; }

  // ---- charges ----
  var LADDER = { kb: [4, 6, 8, 10, 12, 16, 20, 24, 28, 32], hal: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40] };
  function up(e, kg) {
    var L = LADDER[e.pas]; if (L) { for (var i = 0; i < L.length; i++) if (L[i] > kg + .01) return L[i]; return kg; }
    var st = e.pas === "machine" ? 5 : 2.5; return (Math.floor(kg / st + .001) + 1) * st;
  }
  function down(e, kg) {
    var L = LADDER[e.pas]; if (L) { for (var i = L.length - 1; i >= 0; i--) if (L[i] < kg - .01) return L[i]; return kg; }
    var st = e.pas === "machine" ? 5 : 2.5, n = (Math.ceil(kg / st - .001) - 1) * st; return n > 0 ? n : kg;
  }
  function num(x) { var n = parseFloat(String(x == null ? "" : x).replace(",", ".")); return isNaN(n) ? null : n; }
  function fr(n) { return String(Math.round(n * 100) / 100).replace(".", ","); }
  function ymdT(id) { var p = String(id).split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 12).getTime(); }
  function jj(id) { var p = String(id).split("-"); return p[2] + "/" + p[1]; }

  // ---- historique : { exercice: [sorties, de la plus ancienne à la plus récente] } ----
  function history(sessions, now) {
    var H = { ex: {}, ids: [], last: null, days: null, rate: 1, work: {}, n: 0 }, rates = [];
    sessions.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }).forEach(function (x) {
      var d = x.d || {}, meta = {}, any = false, t = +d.sub || ymdT(x.id), row = {}, est = 0;
      if (!d.ex) return;
      (Array.isArray(d.plan) ? d.plan : []).concat(Array.isArray(d.extra) ? d.extra : []).forEach(function (p) { if (p && p.id && !meta[p.id]) meta[p.id] = p; });
      Object.keys(d.ex).forEach(function (id) {
        var st = d.ex[id] || {}, pl = meta[id] || {}, e = find(pl.name || id, id), k = e ? e.id : exKey(pl.name || id);
        var ds = !st.skip && Array.isArray(st.sets) ? st.sets.filter(function (s) { return s && s.done && num(s.v) > 0; }) : [];
        var fl = Array.isArray(st.fl) ? st.fl.slice() : [], com = flat(st.com);
        // anciennes séances, avant les boutons : on lit quand même un vertige noté en commentaire
        if (!st.fl && /vertige|malaise/.test(com) && !/(pas|plus|sans|aucun) (de |eu de )?(vertige|malaise)/.test(com)) fl.push("vertige");
        if (!st.fl && /pas senti|rien senti/.test(com)) fl.push("passenti");
        if (!ds.length && !fl.length) return;
        var cnt = {}, best = null, reps = ds.map(function (s) { return num(s.v); });
        ds.forEach(function (s) { var g = num(s.kg) || 0; cnt[g] = (cnt[g] || 0) + 1; });
        ds.forEach(function (s) { var g = num(s.kg) || 0; if (best == null || cnt[g] >= cnt[best]) best = g; });
        // reps de référence : les séries faites à la charge retenue
        var rr = ds.filter(function (s) { return (num(s.kg) || 0) === best; }).map(function (s) { return num(s.v); });
        var o = { id: x.id, t: t, n: ds.length, kg: best || null, v: rr.length ? Math.floor(rr.reduce(sum, 0) / rr.length + .01) : 0, diff: +st.diff || 0, tv: num(pl.val), fl: fl };
        o.miss = !!(o.diff && o.tv && reps.length && reps.reduce(sum, 0) / reps.length < o.tv * .85);
        if (ds.length) {
          any = true;
          est += secs(ds.length, pl.kind === "time" ? (num(ds[0].v) || 0) * (pl.unit === "min" || (e && e.unit === "min") ? 60 : 1) : 40, pl.rest == null ? 60 : +pl.rest);
          if (e && !e.fin && !e.cardio) e.p.forEach(function (m) { H.work[m] = Math.max(H.work[m] || 0, t); });
        }
        if (row[k]) { if (ds.length > row[k].n) row[k] = o; } else row[k] = o;
      });
      if (!any) return;
      Object.keys(row).forEach(function (k) { (H.ex[k] = H.ex[k] || []).push(row[k]); });
      H.last = { id: x.id, t: t, ex: row }; H.ids.push(x.id); H.n++;
      if (d.dur > 25 * 60000 && est > 15 * 60) rates.push(d.dur / 1000 / est);
    });
    if (H.last) H.days = Math.floor((now - H.last.t) / DAY);
    // durée réelle / durée calculée, sur les 5 dernières séances chronométrées
    var r = rates.slice(-5).sort(function (a, b) { return a - b; });
    if (r.length) { var md = r.length % 2 ? r[(r.length - 1) / 2] : (r[r.length / 2 - 1] + r[r.length / 2]) / 2; H.rate = Math.min(1.5, Math.max(.8, md)); }
    // aucune découverte sur les 2 dernières séances : place à un nouvel exercice
    H.disc = !Object.keys(H.ex).some(function (k) { return byId[k] && H.ids.slice(-2).indexOf(H.ex[k][0].id) >= 0; });
    H.off = H.days != null && H.days >= 10;
    H.vertige = !!H.last && Object.keys(H.last.ex).some(function (k) { return H.last.ex[k].fl.indexOf("vertige") >= 0; });
    H.dosMal = !!H.last && Object.keys(H.last.ex).some(function (k) { return byId[k] && byId[k].dos && H.last.ex[k].fl.indexOf("douleur") >= 0; });
    return H;
  }
  function flat(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function sum(a, b) { return a + b; }
  function secs(sets, work, rest) { return sets * work + Math.max(0, sets - 1) * rest + 45; }
  function outs(H, e) { return (H.ex[e.id] || []).filter(function (o) { return o.n > 0; }); }
  function bad(o) { return o.fl.indexOf("douleur") >= 0 || o.fl.indexOf("vertige") >= 0; }
  // écarté : signalé à la dernière séance, ou deux fois sur les trois dernières sorties
  function blocked(H, e) {
    var l = H.last && H.last.ex[e.id]; if (l && bad(l)) return "Douleur ou vertige signalé la dernière fois";
    if ((H.ex[e.id] || []).slice(-3).filter(bad).length >= 2) return "Douleur ou vertige signalé deux fois";
    return null;
  }
  // avis : { id: { p: pause jusqu'à (ms), x: 1 jamais, a: 1 j'aime } }
  function paused(opt, e, now) { var a = (opt.avis || {})[e.id]; return !!a && (!!a.x || (a.p || 0) > now); }
  function liked(opt, e) { var a = (opt.avis || {})[e.id]; return !!a && !!a.a; }
  function fresh(H, e, now) { return !e.p.some(function (m) { return H.work[m] && now - H.work[m] < 2 * DAY; }); }

  // ---- charge suivante : 1-2 = +1 cran ; 3 = +1-2 reps puis +1 cran ; 4 = pareil ; 5 ou reps ratées = -1 cran ; 10 jours d'arrêt = -1 cran ----
  function next(e, H, now, pf) {
    var a = outs(H, e), o = a[a.length - 1], sets = e.sets, r = { sets: sets, val: e.lo, kg: null, trend: null, isNew: false, why: "" };
    if (!o) {
      r.isNew = true; r.kg = e.kg0 || null;
      r.why = e.kind === "kg" && !r.kg ? "Nouveau. 1re série légère : si tu finis avec plus de 4 reps en réserve, monte d'un cran à la suivante, jusqu'à en garder 2 ou 3."
        : "Nouveau. Commence tranquille, garde 2 ou 3 reps en réserve.";
      if (e.kind === "time") r.why = "Nouveau. Commence tranquille, arrête avant de perdre la position.";
      return r;
    }
    var unit = e.kind === "time" ? (e.unit === "min" ? " min" : " s") : "", d = o.diff, v = o.v, kg = o.kg;
    var was = (e.kind === "kg" && kg ? fr(kg) + " kg × " : "") + v + (unit || (e.kind === "kg" ? "" : " reps")) + " le " + jj(o.id) + (d ? ", noté " + d + "/5" : "");
    var load = e.kind === "kg" && kg, mv = 0, why = "pareil";
    var S = e.kind === "time" ? (e.unit === "min" ? 1 : 5) : 1;
    r.kg = kg; r.val = Math.max(1, v);
    if (H.off) { mv = -1; why = "10 jours d'arrêt ou plus, on reprend un cran plus bas"; }
    else if (d === 5 || o.miss) { mv = -1; why = d === 5 ? "trop dur, un cran plus bas" : "reps pas tenues, un cran plus bas"; }
    else if (d === 1 || d === 2) { mv = 2; why = "facile, on monte"; }
    else if (d === 3) { mv = 1; why = "bon niveau, on progresse"; }
    else if (d === 4) why = "dur, on garde pareil";
    if (mv > 0 && now - o.t > 21 * DAY) { mv = 0; why = "pas fait depuis plus de 3 semaines, on reprend pareil"; }
    // dos à ménager : une charge qui sollicite le bas du dos ne monte qu'après deux sorties propres de suite
    if (mv > 0 && load && e.dos && ((pf && pf.menager) || ["dos"]).indexOf("dos") >= 0 && (mv === 2 || v >= e.hi)) {
      var o2 = a[a.length - 2]; if (!(o2 && o2.diff && o2.diff <= 3 && (o2.kg || 0) >= kg && !bad(o2))) { mv = 0; why = "charge le bas du dos, on confirme une fois avant de monter"; }
    }
    // jamais de hausse après une douleur ou un vertige, ni sur un muscle travaillé il y a moins de 48 h
    if (mv > 0 && bad(o)) { mv = 0; why = "gêne signalée, on ne monte pas"; }
    if (!fresh(H, e, now) && !e.cardio && !e.fin) { r.sets = Math.min(sets, 2); r.short = 1; if (mv > 0) { mv = 0; why = "muscle travaillé il y a moins de 48 h, 2 séries et même charge"; } else why += ", 2 séries (moins de 48 h)"; }
    if (e.fin) { r.val = e.id === "mob" ? Math.min(e.hi, Math.max(e.lo, v)) : e.lo; r.trend = "eq"; r.why = was + "."; return r; }
    if (load) {
      if (mv === -1) { r.kg = down(e, kg); r.val = Math.min(e.hi, Math.max(e.lo, o.tv && o.miss ? o.tv : v)); if (r.kg === kg) r.val = Math.max(1, v - 2); }
      else if (mv === 2 || (mv === 1 && v >= e.hi)) { r.kg = up(e, kg); r.val = r.kg > kg * 1.1 ? e.lo : Math.min(e.hi, Math.max(e.lo, v)); }
      else if (mv === 1) r.val = Math.min(e.hi, v + 2);
      else r.val = Math.min(Math.max(e.hi, v), v);
    } else if (mv === -1 && o.miss && d !== 5 && !H.off) r.val = Math.max(1, v); // déjà sous l'objectif : on repart de ce qui a été tenu
    else if (mv === -1) r.val = Math.max(S, v - (e.kind === "time" && S === 5 ? 10 : e.cardio ? 2 : 2));
    else if (mv > 0) {
      var w = v + S * mv; r.val = Math.max(Math.min(v, e.hi), Math.min(e.hi, w));
      if (v >= e.hi && !e.cardio) why = "maximum atteint, ralentis le mouvement ou choisis une variante plus dure";
      if (v >= e.hi && e.cardio) why = "durée d'échauffement atteinte";
    }
    if (e.cardio) r.val = Math.min(e.hi, Math.max(4, r.val));
    if (H.off && !e.cardio) r.sets = Math.min(r.sets, 2);
    var c = (r.kg || 0) - (kg || 0) || r.val - v; r.trend = c > 0 ? "up" : c < 0 ? "down" : "eq";
    r.why = was + " : " + why + ".";
    return r;
  }

  // ---- cibles ----
  // chaque raccourci se découpe en sous-cibles [muscles, poids] pour équilibrer la séance
  var GOALS = {
    full: ["Full body", [["dorsaux", 1], ["quads", 1], ["pecs", 1], ["ischios", .9], ["delt_ant", .8], ["fessiers", .7], ["abdos", .7], ["delt_post", .5], ["biceps", .5], ["triceps", .5]]],
    haut: ["Haut du corps", [["dorsaux", 1], ["pecs", 1], ["delt_ant", .9], ["biceps", .7], ["triceps", .7], ["delt_post", .7]]],
    dos: ["Dos", [["dorsaux", 1], ["delt_post trapezes", .8], ["lombaires", .6]]],
    pecs: ["Pecs", [["pecs", 1]]],
    epaules: ["Épaules", [["delt_ant", 1], ["delt_post", .9]]],
    bras: ["Bras", [["biceps", 1], ["triceps", 1]]],
    jambes: ["Jambes", [["quads", 1], ["ischios", 1], ["fessiers", .8], ["mollets", .5], ["adducteurs", .4], ["abducteurs", .4]]],
    fessiers: ["Fessiers", [["fessiers", 1], ["abducteurs", .7]]],
    abdos: ["Abdos", [["abdos", 1], ["obliques", .9]]]
  };
  var MN = { pecs: "Pectoraux", delt_ant: "Épaules (avant)", delt_post: "Épaules (arrière)", biceps: "Biceps", triceps: "Triceps", avantbras: "Avant-bras", abdos: "Abdominaux", obliques: "Obliques",
    quads: "Quadriceps", adducteurs: "Adducteurs", abducteurs: "Moyen fessier", fessiers: "Fessiers", ischios: "Ischio-jambiers", mollets: "Mollets", dorsaux: "Grands dorsaux", trapezes: "Trapèzes", lombaires: "Lombaires" };
  function goalLabel(k) { return GOALS[k] ? GOALS[k][0] : MN[k] || k; }
  function goalMuscles(k) { return GOALS[k] ? GOALS[k][1].reduce(function (a, x) { return a.concat(x[0].split(" ")); }, []) : [k]; }
  function subs(goals, w0) {
    var out = [];
    goals.forEach(function (k, i) {
      var w = (i === 0 && goals.length > 1 ? 1.7 : 1) * (w0 || 1);
      (GOALS[k] ? GOALS[k][1] : [[k === "trapezes" ? "trapezes delt_post" : k === "avantbras" ? "avantbras biceps" : k, 1]]).forEach(function (g) { out.push({ m: g[0].split(" "), w: w * g[1], done: 0 }); });
    });
    return out;
  }
  function has(a, b) { return a.some(function (x) { return b.indexOf(x) >= 0; }); }

  // ---- choix des exercices : rend une liste d'identifiants ----
  // opt : { goals, min, profile, avoid:{id:n}, ban:{id:1} }
  function compose(H, opt, now) {
    var pf = opt.profile || {}, avoid = opt.avoid || {}, ban = opt.ban || {}, back = (pf.menager || ["dos"]).indexOf("dos") >= 0, maxNew = H.n < 3 ? 99 : opt.min >= 75 ? 2 : 1;
    var picks = [], T = subs(opt.goals), cov = {}, lastIds = H.last ? H.last.ex : {}, extra = 0;
    function isNew(e) { return !outs(H, e).length && !e.perso; }
    function ok(e) {
      if (e.cardio || e.fin || ban[e.id] || paused(opt, e, now) || picks.indexOf(e) >= 0 || blocked(H, e)) return false;
      if (picks.some(function (x) { return x.fam === e.fam; })) return false;
      if (isNew(e) && picks.filter(isNew).length >= maxNew) return false;
      // bas du dos à ménager : un seul exercice qui le charge, jamais un nouveau d'office, aucun après une douleur
      if (back && e.dos && (isNew(e) || H.dosMal || picks.some(function (x) { return x.dos; }))) return false;
      return true;
    }
    function score(e) {
      var s = 0, hit = false;
      T.forEach(function (g) { var v = has(e.p, g.m) ? 1 : has(e.s, g.m) ? .25 : 0; if (v === 1) hit = true; s += v * g.w / (1 + 1.4 * g.done); });
      if (!hit) return -1;
      s += e.big ? .15 : 0;
      e.p.forEach(function (m) { s -= .2 * (cov[m] || 0); });
      if (isNew(e)) s -= H.disc ? .12 : .4; // une découverte de temps en temps, pas à chaque fois
      if (e.fam === "souffle") s -= .5;
      if (liked(opt, e)) s += .25;
      // lassitude : plus il est revenu ces six dernières séances, moins il est prioritaire
      s -= .04 * outs(H, e).filter(function (o) { return H.ids.slice(-6).indexOf(o.id) >= 0; }).length;
      if (lastIds[e.id]) s -= .2;
      if (!fresh(H, e, now)) s -= .25;
      var a = outs(H, e), o = a[a.length - 1]; if (o && o.fl.indexOf("passenti") >= 0) s -= .6;
      if (o && o.diff === 5) s -= .25;
      if (a.slice(-5).some(bad)) s -= .4;
      return s - .55 * (avoid[e.id] || 0);
    }
    function add(e) {
      picks.push(e); e.p.forEach(function (m) { cov[m] = (cov[m] || 0) + 1; });
      T.forEach(function (g) { g.done += has(e.p, g.m) ? 1 : has(e.s, g.m) ? .3 : 0; });
    }
    function ids() { return picks.map(function (e) { return e.id; }); }
    function fits(e) { return build(H, ids().concat(e.id), opt, now).est <= opt.min + 2; }
    function fill(minScore) {
      for (var g = 0; g < 14; g++) {
        var c = list().filter(ok).map(function (e) { return { e: e, s: score(e) }; }).filter(function (x) { return x.s > minScore; }).sort(function (a, b) { return b.s - a.s || (a.e.id < b.e.id ? -1 : 1); });
        var hit = c.filter(function (x) { return fits(x.e); })[0]; if (!hit) return; add(hit.e);
      }
    }
    // un gainage à chaque séance, choisi d'abord pour qu'il tienne toujours dans la durée
    var T0 = T; T = T.concat([{ m: ["abdos", "obliques", "lombaires"], w: .5, done: 0 }]);
    var core = list().filter(function (e) { return e.core && ok(e); }).map(function (e) { var a = outs(H, e), o = a[a.length - 1]; return { e: e, s: score(e) - (o ? 0 : .2) }; }).sort(function (a, b) { return b.s - a.s; })[0];
    T = T0; if (core) add(core.e);
    fill(-.6);
    // cible trop étroite pour la durée : on complète avec le reste du corps
    if (build(H, ids(), opt, now).est <= opt.min - 8) { extra = picks.length; T = T.concat(subs(["full"], .6)); fill(0); }
    return { ids: ids(), extra: extra ? ids().slice(extra) : [] };
  }

  // ---- mise en forme : charges, ordre, supersets, durée ----
  // règles d'association : les mêmes servent au choix des supersets et aux fiches
  var ANTA = { pecs: "dorsaux", dorsaux: "pecs", biceps: "triceps", triceps: "biceps", quads: "ischios", ischios: "quads", delt_ant: "delt_post", delt_post: "delt_ant", abducteurs: "adducteurs", adducteurs: "abducteurs" };
  var LOW = ["quads", "ischios", "fessiers", "mollets", "adducteurs", "abducteurs"];
  function low(e) { return has(e.p, LOW); }
  // dans la même séance
  function clash(a, b) {
    if (a.fam === b.fam && !a.cardio) return "Même mouvement : un seul des deux par séance";
    if (a.dos && b.dos) return "Les deux chargent le bas du dos : un seul par séance";
    return null;
  }
  // enchaînés en superset
  function clashSet(a, b) {
    var c = clash(a, b); if (c) return c;
    if (a.zone !== b.zone) return "Pas au même endroit dans la salle";
    if (a.zone === ZONES[1]) return "Deux machines : impossible de garder les deux";
    if (a.zone === ZONES[0] || a.fin || b.fin) return "Hors superset";
    if (a.big && b.big) return "Deux gros exercices : le souffle lâche avant les muscles";
    if (has(a.p, b.p)) return "Même muscle principal";
    if (a.grip && b.grip && !(has(a.p, ["biceps"]) || has(b.p, ["biceps"]))) return "La prise fatigue avant le reste";
    if (a.id === "corde" || b.id === "corde") return "Très essoufflant : à faire seul";
    if ((a.dos && has(b.p, ["lombaires"])) || (b.dos && has(a.p, ["lombaires"]))) return "Bas du dos fatigué deux fois de suite";
    if (!a.core && !b.core && (has(a.p, b.s) || has(b.p, a.s))) return "L'un fatigue déjà le muscle de l'autre";
    if ((a.core || b.core) && has(a.p.concat(a.s), ["delt_ant"]) && has(b.p.concat(b.s), ["delt_ant"]) && (has(a.p, ["delt_ant", "pecs"]) || has(b.p, ["delt_ant", "pecs"]))) return "Épaules sollicitées deux fois de suite";
    return null;
  }
  function pairWhy(a, b) {
    if (a.p.some(function (m) { return ANTA[m] && b.p.indexOf(ANTA[m]) >= 0; })) return [3, "Muscles opposés : l'un se repose pendant que l'autre travaille"];
    if (a.core !== b.core && (a.core || b.core)) return [2, "Gainage pendant que le muscle récupère"];
    if (low(a) !== low(b)) return [2, "Haut et bas du corps en alternance"];
    return [1, "Muscles différents"];
  }
  // fiche : avec quoi le combiner, quoi éviter
  function relations(e) {
    var good = [], no = [];
    if (e.cardio || e.fin) return { avec: [], eviter: [] };
    list().forEach(function (x) {
      if (x.id === e.id || x.cardio || x.fin) return;
      var c = clash(e, x), cs = clashSet(e, x), sameMu = has(e.p, x.p);
      if (c) no.push({ e: x, why: c, s: a1(e, x) + 3 });
      else if (x.zone === e.zone && e.zone !== ZONES[1]) { if (cs) no.push({ e: x, why: cs + " (en superset)", s: a1(e, x) }); else { var w = pairWhy(e, x); good.push({ e: x, why: w[1], s: w[0] + a1(e, x), set: 1 }); } }
      else if (!sameMu && (x.big || x.core)) { var w2 = pairWhy(e, x); if (w2[0] >= 2) good.push({ e: x, why: w2[0] === 3 ? "Muscles opposés, dans la même séance" : "Se complètent dans la même séance", s: w2[0] - 1.5 + a1(e, x) }); }
    });
    function top(a, n) { // au plus deux par raison, pour montrer des cas différents
      var c = {}; return a.sort(function (x, y) { return y.s - x.s; }).filter(function (x) { c[x.why] = (c[x.why] || 0) + 1; return c[x.why] <= 2; }).slice(0, n);
    }
    return { avec: top(good, 5), eviter: top(no, 5) };
  }
  function a1(e, x) { return x.perso ? 0 : x.big ? .2 : .1; }
  function tgt(e, r) {
    var u = e.kind === "time" ? (e.unit === "min" ? " min" : " s") : "";
    if (r.sets === 1 && u === " min") return r.val + u + (e.cardio ? " · tu peux parler" : " · fin de séance");
    return r.sets + " × " + r.val + u + (e.side ? " " + e.side : "") + (e.kind === "kg" ? r.kg ? " · " + fr(r.kg) + " kg" : " · charge à trouver" : "");
  }
  function item(e, r) {
    return { id: e.id === "elli" ? "cardio" : e.id, zone: e.zone, grp: null, trend: r.trend, tip: r.isNew ? "nouveau" : e.kind === "kg" && r.kg ? fr(r.kg) + " kg" : r.val + (e.kind === "time" ? e.unit === "min" ? " min" : " s" : " reps"),
      name: e.name, kind: e.kind, unit: e.unit, sets: r.sets, val: r.val, kg: r.kg == null ? null : r.kg, rest: e.rest, tgt: tgt(e, r), note: r.why, mu: { p: e.p, s: e.s } };
  }
  function build(H, ids, opt, now) {
    var pf = opt.profile || {}, always = pf.toujours || ["mck", "mob"], prog = [], used = {};
    function dose(e) { return next(e, H, now, pf); }
    // cardio : celui choisi, sinon l'autre que la dernière fois
    var CD = [byId.elli, byId.esca, byId.velo, byId.tapis].filter(function (e) { return !blocked(H, e) && !paused(opt, e, now); });
    var cd = byId[opt.cardio] || CD.filter(function (e) { return !(H.last && H.last.ex[e.id]); })[0] || CD[0] || byId.elli;
    var c = dose(cd); if (c.isNew) c.val = 8; if (opt.min <= 35) c.val = Math.min(c.val, 6); prog.push(item(cd, c));
    ids.forEach(function (id) { used[id] = 1; });
    var pos = {}; ids.forEach(function (id, i) { pos[id] = i; });
    var gc = 0;
    ZONES.slice(1).forEach(function (z, zi) {
      var L = ids.map(get).filter(function (e) { return e && e.zone === z && !e.fin && !e.cardio; })
        .sort(function (a, b) { return (b.big ? 1 : 0) - (a.big ? 1 : 0) || (a.core ? 1 : 0) - (b.core ? 1 : 0) || pos[a.id] - pos[b.id]; });
      while (L.length) {
        var a = L.shift(), b = null;
        // superset : jamais sur deux machines, ni juste après une séance avec vertige
        if (zi > 0 && !H.vertige) {
          var bi = -1, bs = 0;
          L.forEach(function (x, i) { if (clashSet(a, x)) return; var w = pairWhy(a, x)[0] - i * .01; if (w > bs) { bs = w; bi = i; } });
          if (bi >= 0) b = L.splice(bi, 1)[0];
        }
        var ia = item(a, dose(a)); prog.push(ia);
        if (b) { var ib = item(b, dose(b)); ia.grp = ib.grp = (zi === 1 ? "P" : "S") + (++gc); ib.rest = Math.max(a.rest, b.rest); ia.rest = 0; prog.push(ib); }
      }
    });
    always.forEach(function (id) { var e = byId[id]; if (!e) return; var r = dose(e); if (id === "mob") r.val = opt.min <= 35 ? 5 : opt.min >= 75 ? 10 : 8; var it = item(e, r); it.fixe = 1; prog.push(it); });
    prog[0].fixe = 1;
    return { prog: prog, est: estimate(prog, H.rate) };
  }
  function estimate(prog, rate) {
    var s = 0; prog.forEach(function (e) { s += secs(e.sets, e.kind === "time" ? e.val * (e.unit === "min" ? 60 : 1) : 40, e.rest); });
    return Math.round(s * (rate || 1) / 60);
  }
  // programme complet, au même format que ceux du dépôt
  function plan(H, ids, opt, now) {
    var b = build(H, ids, opt, now), pf = opt.profile || {}, al = [];
    if (H.vertige) al.push("Vertige signalé la dernière fois : pas de superset, et tu arrêtes la séance s'il revient.");
    if (H.off) al.push("Reprise après " + H.days + " jours : un cran plus bas, sans forcer.");
    al.push(pf.alerte || "Garde 2 ou 3 reps en réserve. Douleur, vertige ou fourmillement : tu arrêtes l'exercice.");
    return { comp: 1, theme: opt.goals.map(goalLabel).join(", "), alert: al.join(" "), prog: b.prog, est: b.est, goals: opt.goals.slice(), min: opt.min };
  }
  // remplaçants : mêmes muscles principaux, les plus proches d'abord
  function swaps(H, id, ids, opt, now) {
    var e = byId[id]; if (!e) return [];
    return list().filter(function (x) { return x.id !== id && ids.indexOf(x.id) < 0 && !x.fin && !!x.cardio === !!e.cardio && !blocked(H, x) && !paused(opt || {}, x, now) && !ids.some(function (i) { return i !== id && !e.cardio && byId[i] && clash(byId[i], x); }) && (e.cardio || has(x.p, e.p) || (e.core && x.core)); })
      .map(function (x) { return { e: x, s: x.p.filter(function (m) { return e.p.indexOf(m) >= 0; }).length * 2 + (outs(H, x).length ? 1.2 : 0) + (liked(opt || {}, x) ? .6 : 0) + (x.fam === e.fam ? .5 : 0) }; })
      .sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.e; });
  }

  return { ZONES: ZONES, GOALS: GOALS, list: list, find: find, get: get, exKey: exKey, setCustom: setCustom, cleanCustom: cleanCustom, history: history, next: next, compose: compose, build: build, plan: plan, swaps: swaps,
    estimate: estimate, blocked: blocked, relations: relations, paused: paused, goalLabel: goalLabel, goalMuscles: goalMuscles, tgt: tgt, tried: function (H, e) { return outs(H, e).length > 0; } };
})();
if (typeof module !== "undefined") module.exports = Coach;
