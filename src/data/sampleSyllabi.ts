export interface SampleSyllabus {
  id: string;
  label: string;
  title: string;
  content: string;
}

export const SAMPLE_SYLLABI: SampleSyllabus[] = [
  {
    id: "bio",
    label: "Cell Biology & Genetics",
    title: "Cell Biology & Molecular Genetics Exam",
    content: `Unit 1: Cellular Organization & Organelles
- Prokaryotic vs. Eukaryotic cell structure
- Functions of mitochondria, chloroplasts, Golgi apparatus, endoplasmic reticulum, and lysosomes
- Fluid mosaic model of the plasma membrane, passive diffusion, osmosis, and active transport (Na+/K+ pump)

Unit 2: Cellular Respiration & Photosynthesis
- Glycolysis, Krebs cycle (citric acid cycle), and oxidative phosphorylation (ATP synthase)
- Light-dependent reactions in thylakoids vs. Calvin cycle in the stroma

Unit 3: DNA Replication & Gene Expression
- Semi-conservative DNA replication (helicase, DNA polymerase, Okazaki fragments)
- Transcription (mRNA synthesis) and translation at ribosomes (codons, tRNA, anticodons)
- Mendelian inheritance, dominant/recessive alleles, and Punnett square probability`,
  },
  {
    id: "python",
    label: "Python Data Structures",
    title: "Python Programming & Data Structures",
    content: `Module 1: Core Python Syntax & Control Flow
- Variables, dynamic typing, lists, tuples (immutability), dictionaries, and sets
- List comprehensions, slicing, and lambda expressions
- Exception handling with try, except, else, and finally

Module 2: Functions, Recursion & Complexity
- Scope (LEGB rule), *args and **kwargs, default mutable argument pitfalls
- Recursion base cases and call stack depth
- Big-O time complexity of linear search O(n), binary search O(log n), and hash table lookup O(1)

Module 3: Linear & Tree Structures
- Stacks (LIFO) and Queues (FIFO) implementation and use cases
- Singly linked lists vs. dynamic arrays
- Binary Search Trees (BST): in-order traversal, insertion, and average vs. worst-case search complexity`,
  },
  {
    id: "econ",
    label: "Macroeconomics",
    title: "Principles of Macroeconomics",
    content: `Topic 1: Measuring National Output & Inflation
- Nominal vs. Real GDP, GDP deflator, and expenditure approach (C + I + G + NX)
- Consumer Price Index (CPI), inflation rate, and types of unemployment (frictional, structural, cyclical)

Topic 2: Aggregate Demand & Aggregate Supply
- Factors shifting AD and SRAS; long-run aggregate supply (LRAS) at potential GDP
- Stagflation, inflationary gaps, and recessionary gaps

Topic 3: Fiscal & Monetary Policy
- Expansionary vs. contractionary fiscal policy, government spending multiplier
- Central bank tools: open market operations, reserve requirements, and policy interest rates
- Crowding-out effect and liquidity trap`,
  },
  {
    id: "history",
    label: "Modern World History",
    title: "Modern World History (1760–1945)",
    content: `Chapter 1: The Industrial Revolution
- Origins in Great Britain, steam engine (James Watt), factory system, and urbanization
- Social impacts, labor movements, and rise of capitalism vs. early socialism

Chapter 2: Imperialism & World War I
- Causes of WWI (MAIN: Militarism, Alliances, Imperialism, Nationalism) and the 1914 assassination in Sarajevo
- Trench warfare, Treaty of Versailles (1919), and the League of Nations

Chapter 3: Interwar Crisis & World War II
- The Great Depression (1929) and rise of totalitarian regimes in Europe
- Key turning points of WWII: Battle of Britain, Stalingrad, Midway, D-Day, and the founding of the United Nations in 1945`,
  },
];
