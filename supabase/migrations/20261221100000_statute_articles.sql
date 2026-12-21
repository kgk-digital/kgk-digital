-- Card #73: the statute of the KGK e.V. ("Satzung", Stand vom 11. September 2019),
-- article by article, in statute_articles. The same in every environment.
--
-- The German text is the official one, word for word as in the PDF sent by the
-- client, without corrections: "31 September" in § 1.4, 17 years in § 3.1, 25
-- and 22 years in § 10 and 2/3 in § 12 stay as written (team decision,
-- 20.12.2026). Only the general assembly changes the statute (§ 12): a change
-- is a new version of the article (version + 1, is_current), never an edit.
-- The rules the site applies are in the table rules.
--
-- body_de: blocks separated by an empty line; "### " and "#### " start a
-- sub-heading, "- " a list item (domain/statutes/body.ts).
-- The summaries help the readers and have no legal force.

insert into public.statute_articles
  (article_number, sort_order, title_de, summary_de, summary_fr, summary_en, body_de, version, is_current, effective_from)
select v.article_number, v.sort_order, v.title_de, v.summary_de, v.summary_fr, v.summary_en, v.body_de, 1, true, '2019-09-11'
from (values
($t$Präambel$t$, 0, $t$Präambel$t$,
  $t$Gegründet am 08.08.2014 in Kaiserslautern als gemeinnütziger Verein.$t$,
  $t$Fondée le 08.08.2014 à Kaiserslautern comme association d'utilité publique.$t$,
  $t$Founded on 8 Aug 2014 in Kaiserslautern as a non-profit association.$t$,
  $t$Wir, im Raum Kaiserslautern und Umgebung lebende und studierende Kamerunerinnen und Kameruner, sind bereit das kamerunische Gesetz, das die Gründung von Vereinen im Ausland genehmigt (Gesetz Nr. 67 L-19 vom Juni 1967), sowie die Gesetzte der Bundesrepublik Deutschland, die die Gründung ausländischer Vereine in der deutschen Bundesrepublik Deutschland bewilligt, zu respektieren. Wir haben am 08.08.2014 in Kaiserslautern, Tag unserer Gründungsversammlung, beschlossen einen Verein zu gründen und dessen Zwecke auf Gemeinnützigkeit zu richten.$t$),
($t$1$t$, 1, $t$§ 1 Name, Sitz, Sprache, Geschäftsjahr$t$,
  $t$Name KGK, Sitz Kaiserslautern, Sprachen Deutsch, Englisch und Französisch. Das Geschäftsjahr läuft vom 1. Oktober bis Ende September.$t$,
  $t$Nom KGK, siège à Kaiserslautern, langues allemand, anglais et français. L'exercice va du 1er octobre à fin septembre.$t$,
  $t$Name KGK, seat in Kaiserslautern, languages German, English and French. The financial year runs from 1 October to end of September.$t$,
  $t$### 1.1 Name

Der Verein führt den Namen „Kamerunische Gemeinschaft in Kaiserslautern“ (abgekürzt KGK). Er soll in das Vereinsregister eingetragen werden und wird dann den Zusatz „e.V.“ tragen.

### 1.2 Sitz

Der Verein hat seinen Hauptsitz in Kaiserslautern.

### 1.3 Sprachen

Die innerhalb des Vereins gebrauchten Sprachen sind Deutsch, Englisch und Französisch.

### 1.4 Geschäftsjahr

Das Geschäftsjahr des Vereins läuft vom 1. Oktober bis zum 31 September des darauffolgenden Jahres.$t$),
($t$2$t$, 2, $t$§ 2 Zweck des Vereins$t$,
  $t$Gemeinnützig: Kultur, Bildung und Sport fördern, Mitglieder und Neuankömmlinge unterstützen. Nicht religiös, politisch neutral.$t$,
  $t$But non lucratif : culture, éducation et sport, soutien aux membres et aux nouveaux arrivants. Non religieuse, politiquement neutre.$t$,
  $t$Non-profit: promoting culture, education and sport, supporting members and newcomers. Non-religious, politically neutral.$t$,
  $t$- Der Verein verfolgt ausschließlich und unmittelbar gemeinnützige Zwecke im Sinne des Abschnitts "Steuerbegünstigte Zwecke" der Abgabenordnung. Im Rahmen seiner Möglichkeiten strebt der Verein an kulturelle, soziale und wirtschaftliche Informationen über Kamerun zu verbreiten, Bildungstreffen und Sport zu fördern. Für diesen Zweck werden wir, vom KGK für das breite Publikum unter anderem kulturelle Veranstaltungen wie Fußballturniere, Filmprojektionen, Musik, Tänze, Ausflüge, Vorträge, Konzerte und Seminare durchführen. Der Verein führt Veranstaltungen und Maßnahmen zur Vertiefung und Erweiterung des Fachwissens durch. Insbesondere soll er auch der kulturellen und sozialen Allgemeinbildung und der Beziehung zwischen Europa und Afrika bzw. Kamerun, durch Erfahrungsaustausch, Tagungen und sonstige Veranstaltungen dienen. Die Vereinsmitglieder werden regelmäßig über die obengenannten Treffen informiert.

- Nach Möglichkeit wird der Verein seine Mitglieder unterstützen. Dieses erfolgt unter anderem durch:

- Ideen-, Informationen-, Lernmethodenaustausch sowie gegenseitige Unterstützung

- Versammlungen kamerunischer Studierenden und Absolventen in Kaiserslautern, welche als Plattform zum Erfahrungsaustausch dienen

- Unterstützung zur reibungslosen Integration von neu ankommenden Kamerunern in Kaiserslautern.

- Der Verein ist uneigennützig tätig; er verfolgt in erster Linie nicht eigenwirtschaftliche Zwecke.

- Der Verein ist nicht religiös. Der Verein ist politisch neutral.

- Der Verein ist bereit mit anderen afrikanischen Vereinen und Organisationen mit Sitz in der BRD zu kooperieren und Informationen auszutauschen.

- Der Verein kann auch andere Aufgaben übernehmen, die ihm nützlich sind und soweit sie den o. g. Zielen des KGK entsprechen.

- Der Verein, der keine eigenwirtschaftlichen Zwecke verfolgt, ist selbstlos tätig und erstrebt keinen Gewinn. Die Mittel des Vereins dürfen nur für die satzungsmäßigen Zwecke verwendet werden. Die Mitglieder erhalten keine Zuwendung aus den Mitteln des Vereins. Es darf keine Person durch Ausgaben, die dem Zweck des Vereins fremd sind, der durch unverhältnismäßig hohe Vergütungen begünstigt werden.$t$),
($t$3$t$, 3, $t$§ 3 Erwerb der Mitgliedschaft$t$,
  $t$Mitglied werden kann, wer mindestens 17 Jahre alt ist und in Kaiserslautern und Umgebung wohnt oder arbeitet. Schriftlicher Antrag, die Mitgliederversammlung entscheidet.$t$,
  $t$Peut adhérer toute personne de 17 ans et plus qui vit ou travaille à Kaiserslautern et environs. Demande écrite, l'assemblée des membres décide.$t$,
  $t$Anyone aged 17+ who lives or works in or around Kaiserslautern can join. Written application; the members' assembly decides.$t$,
  $t$### 3.1 Ordentliche Mitgliedschaft

1) Mitglied des Vereins kann jede natürliche Person werden, die das siebzehnte Lebensjahr vollendet hat und die im Punkt 2) ernannten Voraussetzungen erfüllt. Bei Minderjährigen ist die Zustimmung bzw. Unterschrift des gesetzlichen Vertreters erforderlich.

2) Voraussetzungen:

- Besitz eines Wohnsitzes in Kaiserslautern und seiner Umgebung oder Ausübung einer Tätigkeit in Kaiserslautern.

- Genehmigung der Aufnahme nach dem Stellen eines schriftlichen Aufnahmeantrags an den Vorstand.

Über die Aufnahme entscheidet die Mitgliederversammlung nach freiem Ermessen. Es besteht keine Verpflichtung dem Antragsteller bei Ablehnung seines Aufnahmeantrags, Gründe der Ablehnung mitzuteilen.

### 3.2 Ehrenmitgliedschaft

Auf Vorschlag des Vorstandes, kann die Mitgliederversammlung Personen zu Ehrenmitgliedern aufgrund außerordentlicher Leistung gegenüber dem Verein berufen werden.$t$),
($t$4$t$, 4, $t$§ 4 Dauer und Beendigung der Mitgliedschaft$t$,
  $t$Die Mitgliedschaft verlängert sich mit der Beitragszahlung. Ohne Zahlung ruht sie (kein Stimmrecht); nach 2 Jahren Ruhen folgt der automatische Ausschluss. Pflicht: an mindestens der Hälfte der Versammlungen teilnehmen.$t$,
  $t$L'adhésion se renouvelle avec la cotisation. Sans paiement, elle est suspendue (pas de vote) ; après 2 ans, exclusion automatique. Obligation : assister à au moins la moitié des assemblées.$t$,
  $t$Membership renews with payment of the fee. Without payment it is suspended (no vote); after 2 years, automatic exclusion. Members must attend at least half of the assemblies.$t$,
  $t$1) Die Mitgliedschaft eines Vereinsmitgliedes wird am Ende jedes Geschäftsjahres mit der Zahlung des Jahresbeitrags verlängert. Wird die Mitgliedschaft nicht verlängert, ruht sie. Das betreffende Mitglied ist dann weder stimmberechtigt noch wählbar. Ruht die Mitgliedschaft 2 Jahre in Folge, so wird das betroffene Mitglied automatisch aus der Gemeinschaft ausgeschlossen; eine Wiederaufnahme erfolgt dann nur durch einen neuen schriftlichen Antrag.

2) Die Mitgliedschaft endet durch den Tod, den Ausschluss oder den Austritt aus dem Verein.

3) Wenn ein Mitglied schuldhaft in grober Weise die Interessen des Vereins verletzt hat, kann es aus dem Verein ausgeschlossen werden. Über den Ausschluss beschließt die Mitgliederversammlung mit einer Mehrheit von drei Fünftel (3/5) der Mitglieder. Der Beschluss ist schriftlich zu begründen und dem Mitglied zuzusenden. Vor der Beschlussfassung muss dem Mitglied Gelegenheit zur mündlichen oder schriftlichen Stellungnahme gegeben werden.

4) Der Austritt erfolgt durch schriftliche Erklärung gegenüber dem Vorstand. Er kann nur zum Ende eines Geschäftsjahres erklärt werden, wobei die Kündigungsfrist von einem Monat einzuhalten ist.

5) Die Ehrenmitgliedschaft erlischt durch Aberkennung durch die Mitgliederversammlung, durch schriftlichen Rücktritt oder mit dem Tode.

### 6.1) Aufgaben eines ordentlichen Mitglieds

a) Die Mitgliedschaft ist nicht übertragbar und nicht vererblich

b) Die Ausübung der Mitgliedschaftsrechte kann nicht einem dritten überlassen werden

c) Alle Mitglieder sind verpflichtet sämtliche durch die Satzung bestimmte Richtlinien zu respektieren und zu befolgen, sowie alle satzungsgemäß erfassten Beschlüsse streng zu beachten und sie in die Praxis umzusetzen

d) Alle Mitglieder sind verpflichtet ihren Beitrag zu zahlen. Es wird ihnen durchaus dringend empfohlen, dieser Verpflichtung frühzeitig und vor Ablauf der vom amtierenden Vorstand festgelegten Frist nachzukommen

e) Der Mitgliedsbeitrag ist nur für die Dauer von einem Geschäftsjahr gültig und muss zur Beibehaltung der Mitgliedschaft jedes Jahr neu bezahlt werden

f) Jedes Mitglied verpflichtet sich an mindestens der Hälfte aller ordentlichen Mitgliedsversammlungen des laufenden Geschäftsjahrs teilzunehmen

### 6.2) Rechte eines Mitglieds

a) Nur Mitglieder, die ihre Beiträge bezahlt und die im §6 Abschnitt. 6.1. genannten Punkte erfüllen sind stimmberechtigt. Sonst haben sie kein Stimmrecht und dürfen jedoch an den ordentlichen und außerordentlichen Mitgliederversammlungen teilnehmen sowie ihre Meinungen äußern und Vorschläge machen.

b) Mitglieder dürfen an Satzungsänderungen, an der Änderung des Vereinszweckes und Vereinsauflösung teilnehmen. Es darf außerdem eine außerordentliche Mitgliederversammlung einberufen

c) Ein Mitglied verliert das Stimmrecht in den o.g. Fällen sofort nach Ablauf der Beitragszahlungsfrist. Es erhält es wieder zurück, wenn es den Beitrag vollständig gezahlt und die wegen Fristüberschreitung vom Vorstand festgelegten Strafen beachtet hat

d) Im Falle eines Ausschlusses aus dem Verein wird dem betroffenen Mitglied die Gelegenheit gegeben, unter Festlegung einer angemessenen Frist, sich über die Handlungen zu äußern, die ihm vorgeworfen wurden.

e) Alle Mitglieder haben das Recht, Anlagen des Vereins zu benutzen, wie z. B. Dokumente, und müssen dabei, die vom Vereinsvorstand festgelegten Regelungen sowie Einschränkungen beachten.

f) Die Mitglieder haben das Recht Veranstaltungen und andere Leistungen des Vereins in Anspruch zu nehmen, soweit der Vorstand aus bekannt gegebenen Gründen Einschränkungen und Bedingungen nicht festlegt.

g) Zwei/Drittel (2/3) den gesamten Mitgliedern steht das Recht eine außerordentliche Mitgliederversammlung einzuberufen$t$),
($t$5$t$, 5, $t$§ 5 Mitgliedsbeiträge$t$,
  $t$Jahresbeitrag, Höhe von der Mitgliederversammlung festgelegt. Ehrenmitglieder sind befreit. Keine Rückerstattung.$t$,
  $t$Cotisation annuelle fixée par l'assemblée. Membres d'honneur exemptés. Pas de remboursement.$t$,
  $t$Annual fee set by the assembly. Honorary members are exempt. No refunds.$t$,
  $t$1) Von den Mitgliedern des Vereins werden Jahresbeiträge erhoben

2) Höhe und Fälligkeit der Beiträge werden nach Vorschlag des Vereinsvorstands und durch die Mitgliederversammlung am Anfang jedes Geschäftsjahres festgelegt

3) Die Mitgliederversammlung kann in bestimmten Fällen die Zahlung der Beiträge ganz oder teilweise stunden

4) Ehrenmitglieder sind von der Pflicht zur Zahlung der Jahresbeiträge befreit

5) Der Mitgliedsbeitrag kann nicht zurückerstattet werden; sei es nach einem Ausschluss oder einem freiwilligen Austritt, oder aus triftigen Gründen

6) Bei Nichtzahlung des Mitgliedsbeitrags müssen sich die entsprechenden Mitglieder den von der Satzung vorgesehenen bzw. vom Vorstand getroffenen Strafen und weiteren Rechtseinschränkungen unterwerfen

7) Eine Rückwirkende Erhöhung der Beiträge für abgelaufene Geschäftsjahre ist ausgeschlossen

8) Unter Betrachtung von gewissen Umständen darf der Vorstand in Sonderfällen die Höhe des Mitgliedsbeitrags nachlassen bzw. erhöhen$t$),
($t$6$t$, 6, $t$§ 6 Organe des Vereins$t$,
  $t$Organe: Mitgliederversammlung, Vorstand, Beirat. Versammlung alle 2 Monate, Einladung 1 Woche vorher. Anwesenheit (Beschlussfähigkeit): 1/3 der Mitglieder, für Vorstandswahl und Satzungsänderung 2/3. Mehrheit der Stimmen: einfach, für Satzungsänderungen 3/4 (§ 12 nennt 2/3; bis zur Klärung durch die Mitgliederversammlung gilt die strengere Regel, 3/4).$t$,
  $t$Organes : assemblée, bureau, conseil consultatif. Assemblée tous les 2 mois, convocation 1 semaine avant. Présence requise (quorum) : 1/3 des membres, 2/3 pour l'élection du bureau et la modification des statuts. Majorité des voix : simple, 3/4 pour modifier les statuts (le § 12 indique 2/3 ; en attendant que l'assemblée tranche, la règle la plus stricte, 3/4, s'applique).$t$,
  $t$Bodies: assembly, board, advisory council. Assembly every 2 months, invitation 1 week ahead. Attendance (quorum): 1/3 of members, 2/3 for board elections and statute changes. Majority of votes: simple, 3/4 for statute changes (§ 12 says 2/3; until the assembly settles it, the stricter rule, 3/4, applies).$t$,
  $t$Organe des Vereins sind: die Mitgliederversammlung, der Vorstand und der Beirat

### 6.1 Die Mitgliederversammlung (MV)

a) Die MV ist das höchste, zentrale, oberste beschlussfassende Organ des Vereins. Sie besteht aus allen Mitgliedern.

b) Sie legt die Grundlinien der Vereinspolitik fest.

c) Sie nimmt vom Vorstand den Jahresbericht und die Finanzübersicht entgegen

d) In der Mitgliederversammlung hat jedes Mitglied eine Stimme. Zur Ausübung des Stimmrechts kann ein anderes Mitglied schriftlich bevollmächtigt werden. Die Bevollmächtigung ist für jede Mitgliederversammlung gesondert zu erteilen; ein Mitglied darf jedoch nicht mehr als zwei fremde Stimmen vertreten.

e) Die Mitgliederversammlung findet alle zwei Monate statt. Sie wird vom Vorstand unter Einhaltung einer Frist (Einsendefrist) von einer Woche schriftlich unter Angabe der Tagesordnung einberufen. Jedes Mitglied kann bis spätestens einen Tag vor der Versammlung beim Vorstand schriftlich eine Ergänzung der Tagesordnung beantragen. Der Versammlungsleiter hat zu Beginn der Mitgliederversammlung die Ergänzung bekanntzugeben.

f) Die Mitgliederversammlung wird vom Vorsitzenden, bei dessen Verhinderung vom Generalsekretär, bei dessen Verhinderung vom Schatzmeister geleitet. Ist kein Vorstandsmitglied anwesend, bestimmt die Versammlung den Versammlungsleiter.

g) Die Mitgliederversammlung ist beschlussfähig, wenn mindestens ein Drittel (1/3) sämtlicher Vereinsmitglieder anwesend ist. Bei Beschlussunfähigkeit ist der Vorstand verpflichtet, innerhalb von zwei Wochen eine zweite Mitgliederversammlung mit der gleichen Tagesordnung einzuberufen. Diese ist ohne Rücksicht auf die Zahl der erschienenen Mitglieder beschlussfähig. Hierauf ist in der Einladung hinzuweisen. Für die Wahl oder Abwahl des Vorstandes oder Änderung der Satzung ist jedoch in jedem Falle die Anwesenheit von mindestens zwei Drittel (2/3) der Mitglieder erforderlich.

h) Die Mitgliederversammlung fasst Beschlüsse im Allgemeinen mit einfacher Mehrheit der abgegebenen gültigen Stimmen; Stimmenthaltungen gelten als ungültige Stimmen. Zur Änderung der Satzung ist jedoch eine Mehrheit von drei Vierteln (3/4) der abgegebenen gültigen Stimmen, zur Auflösung des Vereins eine solche von neun Zehnteln (9/10) erforderlich. Eine Änderung des Zwecks des Vereins kann nur mit Zustimmung aller Mitglieder beschlossen werden.

i) Über die in der Vollversammlung gefassten Beschlüsse ist eine Niederschrift aufzunehmen. Sie soll mindestens die Art der Beschlüsse, die Abstimmungsergebnisse, das Datum und die Namen derjenigen, die die Versammlungsbeschlüsse zu beurkunden haben, enthalten. Die Beurkundung erfolgt durch den Generalsekretär, bei dessen Verhinderung durch den Schatzmeister. Sind der Generalsekretär und der Schatzmeister nicht anwesend, bestimmt die Vollversammlung aus der eigenen Reihe einen Protokollführer.

j) Am Ende jedes Geschäftsjahres, ist der Vorstand nach Vorstellung der Jahresbilanz von seinen Pflichten entlastet.

### 6.2 Der Vorstand

Der Vorstand besteht aus:

- einem(er) Vorsitzenden

- einem(er) Vorsitzenden Stellvertreter (in)

- einem/er Generalsekretär(in)

- einem/er Schatzmeister(in)

- einem/er Kassenprüfer (in)

- zwei Kulturreferenten und

- zwei Sportreferenten.

a) Die Mitglieder des Vorstandes sollten folgende Bedingungen erfüllen:

- makellose Vorbildfunktion

- mindestens 1 Jahr Mitgliedschaft

- Wohnsitz in Kaiserslautern

b) Der Verein wird vertreten durch den Vorsitzenden und den (die) Generalsekretär (in). Beide sind einzeln vertretungsbefugt. In geeigneten Fällen kann der Vorstand oder die Mitgliederversammlung einem Mitglied die Vertretungsvollmacht erteilen. Für alle finanziellen Angelegenheiten des Vereins sind der Vorsitzender und der Schatzmeister zuständig.

c) Der Vorstand fasst Beschlüsse in Sitzungen, die vom Vorsitzenden, bei dessen Verhinderung vom Generalsekretär, unter Mitteilung der Tagesordnung einberufen werden. Die Einberufungsfrist von drei Tagen soll eingehalten werden.

d) Der Vorstand ist beschlussfähig, wenn mindestens vier Vorstandsmitglieder (inkl. Der Vorsitzende) anwesend sind. Bei der Beschlussfassung entscheidet die Mehrheit der abgegebenen gültigen Stimmen. Bei Stimmengleichheit entscheidet die Stimme des Vorsitzenden, bei dessen Abwesenheit die des Vorsitzenden-Stellvertreters. Der Vorstand kann im schriftlichen Verfahren beschließen, wenn alle Vorstandsmitglieder dem Gegenstand der Beschlussfassung zustimmen.

e) Der Vorstand ist für alle Angelegenheiten des Vereins zuständig, soweit sie nicht einem anderen Organ zugewiesen sind. Zu seinen Aufgaben gehören insbesondere:

- die Vorbereitung und Einberufung der Mitgliederversammlung sowie die Aufstellung der Tagesordnung

- die Ausführung der Beschlüsse der Mitgliederversammlung und

- die Erstellung eines Jahresberichts, der der Mitgliederversammlung nach Abschluss eines Geschäftsjahres vorzulegen ist.

f) Beim Amtsgericht muss er folgende Anmeldungen vornehmen:

- Satzungsänderung

- Änderung des Vereinszweckes

- Vorstandsänderung

- Vereinsauflösung

g) Er besorgt die Vereinsangelegenheiten und führt den Verein in kollektiver Verantwortung.

h) Er führt die Liquidation nach Auflösung des Vereins durch.

i) Er hat auf Verlangen des Amtsgerichts eine Bescheinigung über die Zahl der Mitglieder einzureichen.

j) Er hat über seine Tätigkeit Auskunft zu geben und Rechenschaft abzulegen.

k) Er legt der M.V. eine ausführliche Bilanz seiner Aktivitäten am Ende der Amtszeit vor.

l) Er beruft außerordentliche M.V. schriftlich ein, unbedingt unter Angabe der Tagesordnung und eventuell unter Einhaltung einer Frist von mindestens einer Woche.

### 6.3 Der Beirat

Der Beirat ist das Bindeglied zwischen der Mitgliederversammlung und dem Vorstand.

#### 6.3.1 Aufgaben

- Beratende Funktion

- Sorgen um das Überleben der Gemeinschaft in Krisenzeiten

- Entlastung des Vorstandes

- Erstellung eines Jahresberichts am Ende des Geschäftsjahres, der der M.V vorzulegen ist.

#### 6.3.2 Mitgliedschaft

Der Beirat besteht aus 3 vom Vorstand vorgeschlagenen, und von den M.V. zugestimmten Mitgliedern. Er ist bei der nächsten Sitzung nach der Vorstandswahl, spätestens jedoch nach 2 Monaten, für die Dauer eines Geschäftsjahres auszuwählen. Er bestimmt selbst seinen Sprecher. Mitglieder des Beirates sollten folgende Bedingungen erfüllen:

- mindestens drei Jahre Mitglied in Folge im Verein

- aktive Teilnahme an den Mitgliederversammlungen.

### 6.4 Vorstandsmitglieder/innen

#### 6.4.1 Vorsitzender

Der Verein wird gerichtlich und außergerichtlich vertreten durch den Vorsitzenden und den Generalsekretär je alleine. Im Innenverhältnis wird bestimmt, dass der Generalsekretär den Verein nur vertreten darf, wenn der Vorsitzende verhindert ist. Demzufolge sind Handlungen, die der Vorsitzende unbefugt vornimmt, dritten gegenüber in jedem Falle wirksam. Er ist aber dem Verein Rechenschaft schuldig.

- Er/sie achtet darauf, dass alle von der MV. festgelegten Aktivitäten durchgeführt werden. Der Vorsitzende hat alle Versammlungsprotokolle zu unterschreiben, zusammen mit dem Generalsekretär oder seinem Stellvertreter.

- Der Vorsitzender und Schatzmeister sind für die Finanzen verantwortlich. Gemeinsam haben sie im Namen des Vereins ein Bankkonto zu eröffnen und nur sie beide dürfen das Konto verwalten. Alle Versammlungen werden unter seinem Vorsitz durchgeführt.

- Er kann einzelne Angelegenheiten auf andere Vorstandmitglieder übertragen. Ihm obliegen im Allgemeinen die Verwaltung und die Leitung des Vereins. In Abwesenheit eines Vorstandsmitglieds kann der Vorsitzende die vorübergehende Vertretung einem anderen Vorstandsmitglied übergeben.

- Beim Ausscheiden eines Vorstandsmitglieds kann der Vorsitzende bei der nächsten MV. eine neue Wahl für die leere Stelle organisieren. In der Einberufung muss darauf eindeutig hingewiesen werden. Diese Wahl wird nach dem von der Satzung bestimmten Wahlverfahren durchgeführt.

- Er/sie achtet darauf, dass alle von der MV. getroffenen Strafen und Verhängungen bei satzungswidrigen Handlungen ausgeführt werden.

#### 6.4.2 Stellvertreter/in des Vorstandvorsitzenden

Der Stellvertreter darf in Sonderfällen den Verein bei Abwesenheit des Vorstandvorsitzenden und des Generalsekretären vertreten.

#### 6.4.3 Generalsekretär/in

- Er /Sie führt alle Protokolle über die MV.

- Er/Sie und der Vorsitzende zusammen sind für die Beurkundung der Versammlungsbeschlüsse verantwortlich.

- Er/Sie bewährt sämtliche Dokumente des Vereins.

- Er/Sie ist für das Buch des Vereins verantwortlich.

- Er/Sie erteilt Einladungen zu den MV.

- Er/Sie arbeitet mit den Vorsitzenden eng zusammen.

- Er/Sie ist der Schriftführer des Vereins.

#### 6.4.4 Schatzmeister/in

- Er/Sie und der Vorsitzende sind für die Finanzen des Vereins verantwortlich.

- Er/Sie achtet darauf, dass alle Mitglieder ihren Beitrag gezahlt haben.

- Er/Sie übernimmt gemeinsam mit dem Vorsitzenden die Eröffnung bzw. Verwaltung eines Bankkontos im Namen des Vereins.

- Er/Sie sorgt dafür, dass der Verein keine Schulden macht.

- Er/Sie nimmt Mitgliedsbeiträge sowie Spenden von Ehrenmitgliedern oder Institutionen entgegen und führt ein Finanzbuch durch.

- Er/Sie überwacht das Vermögen des Vereins. Ihm obliegt alle Finanzfrage des Vereins.

- Am Ende des Geschäftsjahres legt er dem Vorstand eine ausführliche Bilanz über die Ein- /Ausgaben des Vereins.

#### 6.4.5 Kulturreferenten

- Sie haben im Einvernehmen mit anderen Vorstandsmitgliedern das Programm für das laufende Amtsjahr auszuarbeiten. Das Programm muss von der MV. gebilligt werden.

- Sie haben für die Vorbereitungen der Vereinsveranstaltungen (kulturelle Abende) zu sorgen.

- Sie haben den kulturellen Kontakt zu anderen Vereinen zu pflegen, auch mit den Medien.

- Sie sind verantwortlich, mit der Unterstützung von Vorstandsmitgliedern und Vereinsmitgliedern, für die Werbung der Veranstaltungen.

- Sie stellen Kontakte mit Sozio- kulturellen Institutionen her.

- Sie fördern die Zusammenarbeit mit den Behörden, sammelt Informationen ausgewählter Art (sozial, wirtschaftlich, kulturell, wissenschaftlich...), die für den Verein relevant sind.

#### 6.4.6 Sportreferenten

- Sie haben im Einvernehmen mit anderen Vorstandsmitgliedern das Programm für das laufende Amtsjahr auszuarbeiten. Das Programm muss von der MV. gebilligt werden.

- Sie haben für die Vorbereitungen der Vereinsveranstaltungen (Turniere, und sportliche Veranstaltungen.) zu sorgen.

- Sie stellen ein jährliches Sportsgramm für alle Mannschaften, die vom Vorstand gebilligt werden.

- Sie arbeiten in enger Beziehung mit Mannschaftsverantwortlichen

- Sie haben Kontakt zu anderen Vereinen im Bezug Sport zu pflegen, auch mit den Medien.

- Sie sind verantwortlich, mit der Unterstützung von Vorstandsmitgliedern und Vereins-Mitgliedern, für die Werbung der Veranstaltungen.

- Sie stellen Kontakte mit sportlichen Vereinen her.

- Sie sind verantwortlich für die sportliche Aktivitäten (allgemeine Organisation und Durchführung) und Fitness der Vereinsmitglieder

#### 6.4.7 Kassenprüfer/in

- Er/sie ist für die Überwachung der Finanzaktivitäten des Vereins zuständig.

- Er/sie überprüft die Finanzgeschäfte und ähnliche Aktivitäten des/der Schatzmeister/in und informiert die MV darüber.

- Er bestätigt die Jahresbilanz des Schatzmeisters.$t$),
($t$7$t$, 7, $t$§ 7 Beurkundung der Beschlüsse$t$,
  $t$Beschlüsse werden schriftlich festgehalten; Protokolle unterschreiben Vorsitz und Generalsekretär.$t$,
  $t$Les décisions sont écrites ; les PV sont signés par le président et le secrétaire général.$t$,
  $t$Decisions are recorded in writing; minutes are signed by the chair and the secretary general.$t$,
  $t$Die in den Vorstandssitzungen und in den MV. gefassten Beschlüsse sind schriftlich vom Generalsekretär niederzulegen. Die Protokolle aber sind durch den Vorsitzenden und den Generalsekretär zu unterschreiben.$t$),
($t$8$t$, 8, $t$§ 8 Finanzen$t$,
  $t$Finanzierung durch Beiträge, Spenden, Sponsoren und Einnahmen. Mittel nur für gemeinnützige Zwecke.$t$,
  $t$Financement par cotisations, dons, sponsors et recettes. Fonds réservés aux buts non lucratifs.$t$,
  $t$Funded by fees, donations, sponsors and income. Funds only for non-profit purposes.$t$,
  $t$Der Verein wird durch die Beiträge der Mitglieder, durch Spenden, Sponsoren und Erlöse, die während seiner Aktivitäten eingenommen worden sind, finanziert.

Es wird ein jährlicher einmaliger Mitgliedsbeitrag vom Vorstand vorgeschlagen und von der MV. zugestimmt.

Der Verein kann jegliche finanzielle Unterstützung von befreundeten Personen und Organisationen ohne jegliche Verpflichtungen dem Geber gegenüber annehmen.

Der Verkauf von Mitgliedskarten soll zur Finanzierung des Vereins beitragen. Dies gilt auch für jeden Verkauf von Gegenständen jeder Art im Namen des Vereins.

Die Mittel des Vereins dürfen ausschließlich für gemeinnützige Zwecke verwendet werden. Spenden zum Verein werden nicht zurückerstattet.$t$),
($t$9$t$, 9, $t$§ 9 Wahlberechtigung$t$,
  $t$Wählen dürfen ordentliche Mitglieder, die an mindestens der Hälfte der Versammlungen teilgenommen haben und keine Schulden beim Verein haben.$t$,
  $t$Votent les membres ordinaires présents à au moins la moitié des assemblées et à jour envers l'association.$t$,
  $t$Ordinary members who attended at least half of the assemblies and owe nothing to the association may vote.$t$,
  $t$Wahlberechtigt sind:

- alle ordentlichen Mitglieder die mindestens an der Hälfte der MV. des laufenden Geschäftsjahres teilgenommen haben

- alle ordentlichen Mitglieder die schuldlos gegenüber dem Verein sind.$t$),
($t$10$t$, 10, $t$§ 10 Wahlverfahren und Kandidatur$t$,
  $t$Eine Wahlkommission leitet die Wahl. Vorstandsmitglieder werden für 1 Jahr gewählt, der Vorsitz höchstens 2 Jahre in Folge.$t$,
  $t$Une commission électorale organise le vote. Mandat d'un an pour le bureau ; présidence 2 ans consécutifs au maximum.$t$,
  $t$An election committee runs the vote. Board members serve 1 year; the chair at most 2 consecutive years.$t$,
  $t$Die Wahl wird durch eine Wahlkommission, die vom Vorstand nominiert wird, geleitet. Sie hat folgende Aufgaben:

- Sie nehmen Kandidaturen entgegen

- Sie lesen jedem Kandidaten alle Rechte, Aufgaben und Rollen vor, die ihm durch sein Amt zugewiesen sein werden.

- Die Mitglieder wählen und setzen die Mitglieder des Vorstandes ggf. der Kommissionen in einfacher Wahl per Stimmzettel mit der Mehrheit der abgegebenen Ja- und Nein-Stimmen. Dabei muss die Mindestanzahl der anwesenden und stimmberechtigten Mitglieder nach §8 Abschnitt 8.1 erfüllt werden. Sind die anwesenden stimmberechtigten Mitglieder weniger als erforderlich, so muss diese Sitzung vom Vorstand auf eine Woche frühestens verschoben werden. Dabei wird auf die Anzahl der erschienenen stimmberechtigten Mitglieder keine Rücksicht mehr genommen. In der bei der ersten Sitzung verschickten Tagesordnung muss schon darauf hingewiesen werden.

- Bei Stimmengleichheit wird das Verfahren bis zum gültigen Ergebnis wiederholt.

- Die Vorstandsmitglieder, ausgenommen der Vorstandsvorsitzende, werden für die Dauer von einem Jahr gewählt und können mehrmals wiedergewählt werden.

- Der Vorstandsvorsitzende darf nur 2 Jahre in Folge gewählt werden.

- Nur ordentliche Mitglieder dürfen für jedes Amt kandidieren. Dafür müssen sie aber vorerst einen Aufenthalt im Raum Kaiserslautern vorweisen können.

- Für den Vorsitz sind Mindestalter von 25 Jahren erforderlich. Er/sie muss aber vorerst einen Aufenthalt in Kaiserslautern seit mindestens einem Jahr vorweisen können.

- Für den Vorsitz sind Mindestalter von 22 Jahren erforderlich. Er/sie muss aber vorerst eine Stelle im Vorstand auf einer Dauer von mindestens einem Jahr belegt haben.

- Die Amtsperiode beginnt, wenn der gewählte Vorstand die Annahme der Wahl erklärt hat.

- Es wird kein Mitglied gegen seinen Willen zum Vorstand gezwungen.

- Hat sich am Ende der Amtsperiode kein stimmberechtigtes Mitglied zum Vorstand gemeldet, so werden auch nicht stimmberechtigte Mitglieder vorgeschlagen und ernannt.

- Gerät dieses Verfahren zum Scheitern, dann bleibt der bisherige Vorstand nach Ablauf des Geschäftsjahres noch im Amt, bis ein neuer Vorstand gewählt ist.

- Jede Liste stellt ein Programm vor. Die Stellungnahme jedes Kandidaten dürfte ein klares Bild über die Bereitschaft geben, in den Vorstand einzutreten, für den Verein mitzuwirken und die Satzung zu beachten.$t$),
($t$11$t$, 11, $t$§ 11 Auflösung des Vereins$t$,
  $t$Auflösung nur bei Anwesenheit von 2/3 und mit 9/10 der Stimmen. Das Vermögen geht an den Verein der afrikanischen Studenten in Kaiserslautern e.V.$t$,
  $t$Dissolution seulement avec 2/3 de présents et 9/10 des voix. Les biens vont au Verein der afrikanischen Studenten in Kaiserslautern e.V.$t$,
  $t$Dissolution only with 2/3 present and 9/10 of votes. Assets go to the Verein der afrikanischen Studenten in Kaiserslautern e.V.$t$,
  $t$a. Der Verein ist auf unbeschränkte Dauer errichtet.

b. Die Auflösung des Vereins kann nur in einer Mitgliederversammlung bei Anwesenheit von mindestens zwei Drittel der Mitglieder mit einer Mehrheit von neun Zehnteln der abgegebenen gültigen Stimmen beschlossen werden.

c. Falls die Mitgliederversammlung nichts anderes beschließt, sind die im Sinne von § 8.2 genannte Mitglieder vertretungsberechtigte Liquidatoren.

d. Die nach Beendigung der Liquidation vorhandenen Vermögen geht an den Verein „Verein der afrikanischen Studenten in Kaiserslautern e. V.“ mit der Steuernummer: 19/672/1354/7, dass er unmittelbar und ausschließlich für gemeinnützige Zwecke zu verwenden hat.

e. Die vorstehenden Bestimmungen gelten entsprechend, wenn der Verein aus einem anderen Grund aufgelöst wird, seine Rechtsfähigkeit verliert oder der Zweck wegfällt.$t$),
($t$12$t$, 12, $t$§ 12 Satzungsänderungen$t$,
  $t$Satzungsänderung: Anwesenheit von 2/3 der Mitglieder. § 12 nennt eine 2/3-Mehrheit, § 6.1 h eine 3/4-Mehrheit der Stimmen; bis zur Klärung durch die Mitgliederversammlung gilt die strengere Regel, 3/4.$t$,
  $t$Modification des statuts : présence de 2/3 des membres. Le § 12 indique une majorité de 2/3, le § 6.1 h de 3/4 des voix ; en attendant que l'assemblée tranche, la règle la plus stricte, 3/4, s'applique.$t$,
  $t$Statute changes: 2/3 of the members present. § 12 says a 2/3 majority, § 6.1 h a 3/4 majority of votes; until the assembly settles it, the stricter rule, 3/4, applies.$t$,
  $t$1. Die vorstehende Satzung kann abgeändert werden.

2. Die nötige Mehrheit, um den Beschluss zu verabschieden, ist mit einer 2/3 (zwei Drittel) Mehrheit der beschlussfähigen Vollversammlung aus 2/3 (zwei Drittel) der anwesenden Mitglieder gegeben.$t$)
) as v(article_number, sort_order, title_de, summary_de, summary_fr, summary_en, body_de);
