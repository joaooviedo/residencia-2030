import { createNewFsrsCard } from "@/lib/fsrs";
import type { Flashcard, Question } from "@/types/study";

export const INITIAL_QUESTIONS: Question[] = [
  {
    id: "q-cm-1",
    area: "Clínica Médica",
    tag: "volatil",
    banca: "ENARE",
    ano: 2025,
    subtema: "Insuficiência Cardíaca",
    statement:
      "Homem de 66 anos, hipertenso e diabético, apresenta dispneia aos esforços habituais (NYHA II) e ecocardiograma com fração de ejeção do ventrículo esquerdo (FEVE) de 32%. Já faz uso regular de enalapril, carvedilol e espironolactona em doses otimizadas. Qual classe medicamentosa deve ser adicionada para reduzir adicionalmente mortalidade cardiovascular e hospitalizações por IC?",
    options: [
      "Inibidor de SGLT2 (dapagliflozina ou empagliflozina)",
      "Digoxina em dose baixa",
      "Bloqueador de canal de cálcio di-hidropiridínico (anlodipino)",
      "Ivabradina independentemente da frequência cardíaca",
      "Nitrato isolado de longa ação",
    ],
    correctIndex: 0,
    explanation:
      "Na IC com fração de ejeção reduzida (ICFEr), os inibidores de SGLT2 compõem os 4 pilares modificadores de prognóstico (junto a IECA/BRA/INRA, betabloqueador e antagonista mineralocorticoide), reduzindo mortalidade e internações independentemente da presença de diabetes.",
    createdAt: "2026-01-10T09:00:00.000Z",
  },
  {
    id: "q-cm-2",
    area: "Clínica Médica",
    tag: "perene",
    banca: "USP-SP",
    ano: 2024,
    subtema: "Distúrbios Ácido-Base",
    statement:
      "Paciente de 28 anos com diabetes tipo 1 chega ao pronto-socorro sonolento e taquipneico. Gasometria arterial: pH 7,16; HCO3⁻ 10 mEq/L; PaCO2 23 mmHg. Sódio 134 mEq/L; Cloro 98 mEq/L. Qual é o distúrbio ácido-base primário e o comportamento do ânion gap (AG)?",
    options: [
      "Acidose metabólica com ânion gap elevado e compensação respiratória adequada",
      "Acidose metabólica hiperclorêmica (ânion gap normal) sem compensação",
      "Acidose respiratória aguda com alcalose metabólica compensatória",
      "Acidose metabólica com ânion gap elevado associada a acidose respiratória",
    ],
    correctIndex: 0,
    explanation:
      "AG = Na - (Cl + HCO3) = 134 - (98 + 10) = 26 mEq/L (elevado, compatível com cetoacidose). Pela fórmula de Winter, PaCO2 esperada = (1,5 × 10) + 8 ± 2 = 23 ± 2 mmHg. Como a PaCO2 medida é 23 mmHg, a compensação respiratória está adequada.",
    createdAt: "2026-01-10T09:05:00.000Z",
  },
  {
    id: "q-cir-1",
    area: "Cirurgia",
    tag: "perene",
    banca: "UNIFESP",
    ano: 2024,
    subtema: "Trauma (ATLS)",
    statement:
      "Homem de 24 anos, vítima de colisão motociclística, chega à sala de trauma agitado, com PA 80×50 mmHg, FC 132 bpm, turgência jugular bilateral, desvio da traqueia para a esquerda e murmúrio vesicular abolido em hemitórax direito. Qual é a conduta imediata prioritária?",
    options: [
      "Solicitar radiografia de tórax no leito para confirmar pneumotórax",
      "Descompressão torácica imediata com agulha/toracocentese de alívio seguida de drenagem em selo d'água",
      "Pericardiocentese subxifoidea guiada por ultrassom",
      "Intubação orotraqueal imediata antes de qualquer procedimento torácico",
      "Reposição volêmica com 2 L de Ringer lactato e tomografia de tórax",
    ],
    correctIndex: 1,
    explanation:
      "O quadro clínico clássico é de pneumotórax hipertensivo (choque obstrutivo + turgência jugular + abolição do MV + desvio contralateral da traqueia). O diagnóstico é estritamente clínico e exige descompressão imediata, sem atrasar com exame de imagem.",
    createdAt: "2026-01-10T09:10:00.000Z",
  },
  {
    id: "q-cir-2",
    area: "Cirurgia",
    tag: "volatil",
    banca: "PSU-MG",
    ano: 2025,
    subtema: "Vias Biliares",
    statement:
      "Mulher de 54 anos apresenta dor em hipocôndrio direito há 36 horas, febre de 38,3 °C, sinal de Murphy positivo, leucocitose de 14.500/mm³ e ultrassonografia mostrando vesícula com cálculo impactado no infundíbulo e parede de 5 mm, sem disfunção orgânica (Grau I pelos Critérios de Tóquio). Qual a melhor conduta?",
    options: [
      "Antibioticoterapia ambulatorial e colecistectomia após 8 semanas",
      "Colecistectomia videolaparoscópica precoce (idealmente na mesma internação) associada a suporte e antibioticoterapia",
      "Colecistostomia percutânea como primeira escolha em todos os casos",
      "CPRE de urgência antes de avaliar indicação cirúrgica",
    ],
    correctIndex: 1,
    explanation:
      "Na colecistite aguda calculosa leve (Tokyo Grau I) em paciente com bom risco cirúrgico, a colecistectomia videolaparoscópica precoce na mesma internação é o tratamento de escolha, reduzindo tempo de internação e recidivas.",
    createdAt: "2026-01-10T09:15:00.000Z",
  },
  {
    id: "q-go-1",
    area: "GO",
    tag: "perene",
    banca: "UNICAMP",
    ano: 2024,
    subtema: "Obstetrícia — Síndromes Hipertensivas",
    statement:
      "Gestante de 35 semanas chega com PA 166×112 mmHg, cefaleia intensa, escotomas cintilantes e dor epigástrica em barra. Proteinúria de fita +++/4. Além do controle pressórico de urgência, qual medicação é primeira escolha para prevenção de convulsões eclâmpticas?",
    options: [
      "Fenitoína endovenosa em dose de ataque",
      "Diazepam endovenoso em bolus contínuo",
      "Sulfato de magnésio (esquema de Zuspan ou Pritchard)",
      "Nifedipino sublingual isoladamente",
    ],
    correctIndex: 2,
    explanation:
      "A paciente apresenta pré-eclâmpsia com sinais de gravidade / iminência de eclâmpsia. O sulfato de magnésio é inquestionavelmente a droga de escolha tanto para prevenção quanto para tratamento das crises convulsivas da eclâmpsia.",
    createdAt: "2026-01-10T09:20:00.000Z",
  },
  {
    id: "q-go-2",
    area: "GO",
    tag: "volatil",
    banca: "SUS-SP",
    ano: 2025,
    subtema: "Ginecologia — Rastreamento de Câncer do Colo",
    statement:
      "De acordo com as diretrizes brasileiras vigentes do Ministério da Saúde / INCA para rastreamento do câncer do colo do útero em mulheres assintomáticas de risco habitual (imunocompetentes), qual é a faixa etária alvo e a periodicidade após dois exames citopatológicos anuais negativos?",
    options: [
      "Dos 20 aos 60 anos, com coleta anual indefinidamente",
      "Dos 25 aos 64 anos, passando a ser a cada 3 anos após dois exames anuais normais",
      "A partir da sexarca até os 70 anos, a cada 2 anos",
      "Dos 30 aos 65 anos, a cada 5 anos apenas por citologia convencional",
      "Dos 21 aos 64 anos, anualmente independentemente de exames anteriores",
    ],
    correctIndex: 1,
    explanation:
      "No rastreamento citopatológico tradicional do SUS/INCA, o público-alvo são mulheres de 25 a 64 anos que já iniciaram atividade sexual, com intervalo trienal após dois exames anuais consecutivos normais. Atenção: a incorporação gradual do teste molecular de DNA-HPV no SUS torna este tema tipicamente #volatil — sempre acompanhar atualizações de banca.",
    createdAt: "2026-01-10T09:25:00.000Z",
  },
  {
    id: "q-ped-1",
    area: "Pediatria",
    tag: "volatil",
    banca: "ENARE",
    ano: 2025,
    subtema: "Imunizações (PNI)",
    statement:
      "Lactente hígido de 4 meses comparece à UBS com caderneta de vacinação rigorosamente em dia até os 3 meses. Quais vacinas de rotina do Programa Nacional de Imunizações (PNI) estão indicadas nesta visita?",
    options: [
      "Pentavalente (2ª dose), VIP (2ª dose), Pneumocócica 10-valente (2ª dose) e Rotavírus humano (2ª dose)",
      "Meningocócica C (2ª dose), Febre Amarela (1ª dose) e Tríplice Viral",
      "Pentavalente (2ª dose), VOP bivalente (2ª dose) e BCG reforço",
      "Apenas Pentavalente (2ª dose) e Hepatite B isolada",
      "DTP, VIP, Meningocócica ACWY e Varicela",
    ],
    correctIndex: 0,
    explanation:
      "Aos 4 meses no calendário básico do PNI aplicam-se as segundas doses de Pentavalente, VIP (vacina inativada poliomielite), Pneumocócica 10V e VORH (rotavírus). A substituição total da VOP pela VIP nos reforços reforça o caráter #volatil do calendário vacinal.",
    createdAt: "2026-01-10T09:30:00.000Z",
  },
  {
    id: "q-ped-2",
    area: "Pediatria",
    tag: "perene",
    banca: "USP-RP",
    ano: 2024,
    subtema: "Neonatologia — Icterícia Neonatal",
    statement:
      "Recém-nascido a termo, adequado para a idade gestacional, em aleitamento materno exclusivo, apresenta icterícia visível em face e tronco com 14 horas de vida, bilirrubina total de 13 mg/dL (predomínio de indireta) e mãe O negativo com filho A positivo. Qual a principal hipótese e classificação dessa icterícia?",
    options: [
      "Icterícia fisiológica precoce por imaturidade da glicuronil-transferase",
      "Icterícia do leite materno, devendo-se suspender a amamentação por 48 horas",
      "Icterícia patológica por doença hemolítica (incompatibilidade ABO e/ou Rh)",
      "Atresia de vias biliares extra-hepáticas",
    ],
    correctIndex: 2,
    explanation:
      "Toda icterícia que surge nas primeiras 24 horas de vida é considerada patológica até prova em contrário, sendo a doença hemolítica isoimune (incompatibilidade ABO ou Rh) a causa clássica principal.",
    createdAt: "2026-01-10T09:35:00.000Z",
  },
  {
    id: "q-prev-1",
    area: "Preventiva",
    tag: "perene",
    banca: "UNIFESP",
    ano: 2024,
    subtema: "Epidemiologia — Testes Diagnósticos",
    statement:
      "Um novo teste de triagem para determinada doença apresenta sensibilidade de 96% e especificidade de 75%. Ao aplicá-lo em uma população geral com prevalência muito baixa (1%), o que se espera em relação aos seus valores preditivos?",
    options: [
      "Valor preditivo positivo alto e valor preditivo negativo baixo",
      "Valor preditivo positivo baixo e valor preditivo negativo muito alto",
      "Tanto o valor preditivo positivo quanto o negativo independem da prevalência",
      "A sensibilidade cairá proporcionalmente à redução da prevalência",
    ],
    correctIndex: 1,
    explanation:
      "Sensibilidade e especificidade são propriedades intrínsecas do teste, mas VPP e VPN dependem diretamente da prevalência. Em baixa prevalência, muitos positivos serão falsos-positivos (VPP baixo) e a maioria absoluta dos negativos será verdadeira (VPN muito alto).",
    createdAt: "2026-01-10T09:40:00.000Z",
  },
  {
    id: "q-prev-2",
    area: "Preventiva",
    tag: "volatil",
    banca: "ENARE",
    ano: 2025,
    subtema: "Vigilância Epidemiológica",
    statement:
      "Durante plantão em pronto atendimento, você diagnostica um caso suspeito de sarampo em criança de 3 anos não vacinada. De acordo com a Lista Nacional de Notificação Compulsória do Ministério da Saúde, qual é o prazo para notificação desse agravo?",
    options: [
      "Notificação semanal à Secretaria Municipal de Saúde",
      "Notificação mensal consolidada no SINAN",
      "Notificação imediata (em até 24 horas) às três esferas de gestão",
      "Notificação apenas após confirmação sorológica (IgM reagente)",
      "Apenas registro em prontuário, pois não é agravo de notificação compulsória",
    ],
    correctIndex: 2,
    explanation:
      "Doenças exantemáticas febris como sarampo e rubéola exigem notificação compulsória IMEDIATA (em até 24 horas) já na suspeita clínica, permitindo bloqueio vacinal oportuno. A lista de notificação compulsória sofre inclusões frequentes (#volatil).",
    createdAt: "2026-01-10T09:45:00.000Z",
  },
];

export interface SeedFlashcardBase {
  id: string;
  area: Flashcard["area"];
  tag: Flashcard["tag"];
  front: string;
  back: string;
  sourceQuestionId?: string;
}

export const SEED_FLASHCARDS_BASE: SeedFlashcardBase[] = [
  {
    id: "fc-cm-1",
    area: "Clínica Médica",
    tag: "volatil",
    sourceQuestionId: "q-cm-1",
    front:
      "Quais são os 4 pilares medicamentosos que reduzem mortalidade na IC com FEVE reduzida (ICFEr)?",
    back: "1. IECA / BRA ou Sacubitril-Valsartana (INRA)\n2. Betabloqueador (carvedilol, bisoprolol ou succinato de metoprolol)\n3. Antagonista mineralocorticoide (espironolactona / eplerenona)\n4. Inibidor de SGLT2 (dapagliflozina ou empagliflozina — mesmo sem DM).",
  },
  {
    id: "fc-cm-2",
    area: "Clínica Médica",
    tag: "perene",
    sourceQuestionId: "q-cm-2",
    front:
      "Qual a fórmula de Winter para calcular a PaCO₂ esperada na acidose metabólica?",
    back: "PaCO₂ esperada = (1,5 × HCO₃⁻) + 8 ± 2 mmHg.\n\n• PaCO₂ acima do esperado → acidose respiratória associada.\n• PaCO₂ abaixo do esperado → alcalose respiratória associada.",
  },
  {
    id: "fc-cir-1",
    area: "Cirurgia",
    tag: "perene",
    sourceQuestionId: "q-cir-1",
    front:
      "Tríade de Beck no tamponamento cardíaco vs. sinais clássicos do pneumotórax hipertensivo: como diferenciar rapidamente no trauma?",
    back: "• Ambos cursam com choque obstrutivo (hipotensão + turgência jugular).\n• Tamponamento cardíaco: bulhas hipofonéticas + murmúrio vesicular preservado bilateralmente.\n• Pneumotórax hipertensivo: murmúrio vesicular abolido unilateral + hipertimpanismo + desvio contralateral da traqueia.",
  },
  {
    id: "fc-cir-2",
    area: "Cirurgia",
    tag: "volatil",
    front:
      "Segundo o ATLS (10ª edição), qual o local preferencial de descompressão torácica com agulha no adulto com pneumotórax hipertensivo?",
    back: "4º ou 5º espaço intercostal, ligeiramente anterior à linha axilar média (em crianças mantém-se o 2º espaço intercostal na linha hemiclavicular).",
  },
  {
    id: "fc-go-1",
    area: "GO",
    tag: "perene",
    sourceQuestionId: "q-go-1",
    front:
      "Quais são os 3 sinais clínicos clássicos monitorizados para detectar intoxicação pelo sulfato de magnésio na pré-eclâmpsia?",
    back: "1. Reflexo patelar (primeiro a desaparecer — abolição indica suspender infusão)\n2. Frequência respiratória (< 12–16 irpm)\n3. Diurese (< 25–30 mL/h — risco de acúmulo renal).\n\nAntídoto: Gluconato de cálcio 10% IV.",
  },
  {
    id: "fc-go-2",
    area: "GO",
    tag: "volatil",
    front:
      "Qual é o esquema profilático de primeira linha no pré-natal para gestante com alto risco de pré-eclâmpsia (ex.: pré-eclâmpsia prévia, HAS crônica, gestação gemelar)?",
    back: "AAS em baixa dose (100–150 mg/dia à noite), iniciado idealmente entre 12 e 16 semanas (até 20 semanas) até 36 semanas, associado a suplementação de cálcio em populações com baixa ingesta dietética.",
  },
  {
    id: "fc-ped-1",
    area: "Pediatria",
    tag: "perene",
    front:
      "Na reanimação neonatal em sala de parto, quais são os 3 critérios iniciais avaliados ao nascimento (em até 30 s) para definir se o RN pode ir ao contato pele a pele?",
    back: "1. Gestação a termo?\n2. Respirando ou chorando?\n3. Tônus muscular em flexão?\n\nSe todas forem SIM → clampeamento oportuno do cordão e contato pele a pele com a mãe.",
  },
  {
    id: "fc-ped-2",
    area: "Pediatria",
    tag: "volatil",
    sourceQuestionId: "q-ped-1",
    front:
      "Qual a idade máxima recomendada no PNI para administrar a 1ª e a 2ª dose da vacina de rotavírus humano (VORH)?",
    back: "• 1ª dose: aos 2 meses (idade mínima 1 mês e 15 dias; máxima 3 meses e 15 dias).\n• 2ª dose: aos 4 meses (idade mínima 3 meses e 15 dias; máxima 7 meses e 29 dias).\n\nNão repetir a dose se a criança regurgitar ou vomitar após a administração.",
  },
  {
    id: "fc-prev-1",
    area: "Preventiva",
    tag: "perene",
    sourceQuestionId: "q-prev-1",
    front:
      "O que mede o Número Necessário para Tratar (NNT) e como calculá-lo a partir da Redução Absoluta de Risco (RAR)?",
    back: "NNT = 1 / RAR (em proporção) ou 100 / RAR (em %).\n\nRepresenta quantos pacientes precisam receber a intervenção para evitar 1 desfecho desfavorável adicional em comparação ao controle.",
  },
  {
    id: "fc-prev-2",
    area: "Preventiva",
    tag: "volatil",
    front:
      "Quais são os 3 princípios doutrinários (éticos) do SUS previstos na Lei 8.080/1990 e na Constituição?",
    back: "1. Universalidade (acesso a todos os cidadãos)\n2. Integralidade (promoção, prevenção, tratamento e reabilitação)\n3. Equidade (tratar desigualmente os desiguais conforme necessidade).",
  },
];

export const SEED_BASE_DATE = new Date("2026-01-10T12:00:00.000Z");

export function createInitialFlashcards(
  baseDate: Date = SEED_BASE_DATE
): Flashcard[] {
  return SEED_FLASHCARDS_BASE.map((item, idx) => ({
    ...item,
    fsrsCard: createNewFsrsCard(
      new Date(baseDate.getTime() - (10 - idx) * 1000)
    ),
    createdAt: new Date(baseDate.getTime() - (10 - idx) * 60_000).toISOString(),
  }));
}
