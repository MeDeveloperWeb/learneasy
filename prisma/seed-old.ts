import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

const prisma = new PrismaClient();

const SYLLABUS_DATA = [
  {
    title: "Programming Concepts & Data Structure with Python",
    code: "MSCTCC101",
    credit: "4",
    units: {
      "Unit I": [
        "Introduction to Python",
        "Features of Python – interactive, object oriented, interpreted, platform independent.",
        "Python building blocks – identifiers, keywords, indentation, variables, comments.",
        "Python data types – Numbers, String, Tuples, Lists, Dictionary.",
        "Basic operators – arithmetic, comparison/relational, assignment, logical, bitwise, membership, identity operators.",
        "Python operator precedence.",
        "Control flow i.e. conditional statements (if, if else, nested if), looping in Python (while loop, for loop, nested loops), loop manipulation using continue, pass, break, else.",
        "Functions",
        "Use of Python built-in functions (e.g. type, data conversion functions, mathematical functions etc.).",
        "User defined functions – function definition, function calling, function arguments and parameter passing, return statement, scope of variables: global variable and local variable."
      ],
      "Unit II": [
        "Python Modules and Packages",
        "Modules – writing modules, importing modules, importing objects from modules.",
        "Python built-in modules (e.g. numeric and mathematical module, functional programming module).",
        "Python packages, writing Python packages.",
        "NumPy",
        "Methods in NumPy, creating and initializing arrays, reading arrays from files, special initializing functions, slicing and indexing, reshaping arrays, combining arrays."
      ],
      "Unit III": [
        "Data Structures",
        "Definition and applications.",
        "Linear data structures, non-linear data structures.",
        "Arrays",
        "Overview, types of arrays, operations on arrays, arrays vs list.",
        "Stack",
        "Introduction to stack, stack applications – expression evaluation, backtracking, traversal – infix, prefix and postfix concepts.",
        "Stack implementation using Python.",
        "Linked Lists",
        "Singly linked list, doubly linked list, circular linked lists.",
        "Implementation using Python packages for linked list.",
        "Searching",
        "Linear search and binary search.",
        "Queues",
        "Queue applications – breadth first search, depth first search."
      ],
      "Unit IV": [
        "Sorting",
        "Comparison based sorting – Selection Sort, Bubble Sort, Insertion Sort, Merge Sort, Quick Sort, Heap Sort.",
        "Non-Comparison Based Sorting",
        "Counting Sort, Radix Sort, Bucket Sort.",
        "Non-linear Data Structures – Trees",
        "Tree terminology, implementation and applications.",
        "Binary tree implementation, tree traversals.",
        "Binary search trees.",
        "Applications of trees – spanning tree, BST.",
        "Tree traversal – inorder, preorder and postorder concepts."
      ]
    }
  },
  {
    title: "Design and Analysis of Algorithm",
    code: "MSCTCC102",
    credit: "4",
    units: {
      "Unit I": [
        "Algorithm Fundamentals",
        "Algorithm, pseudo code for expressing algorithms, performance analysis – space complexity, time complexity, asymptotic notation – big O notation, omega notation, theta notation and little o notation, recurrences, probabilistic analysis, disjoint set operations, union and find algorithms."
      ],
      "Unit II": [
        "Fundamental Algorithmic Strategies",
        "Brute-Force, Linear search, selection sort.",
        "Greedy: Huffman coding, Fractional knapsack problem, Activity selection problem.",
        "Dynamic Programming: matrix chain multiplication, longest common subsequence, Travelling Salesman Problem.",
        "Branch-and-Bound and Backtracking methodologies for the design of algorithms.",
        "Illustrations of these techniques for Problem-Solving.",
        "Bin Packing, Knapsack, TSP.",
        "Heuristics – characteristics and their application domains."
      ],
      "Unit III": [
        "Graph and Tree Algorithms",
        "Traversal algorithms: Depth First Search (DFS) and Breadth First Search (BFS).",
        "Shortest path algorithms, Transitive closure.",
        "Minimum Spanning Tree, Topological sorting, Network Flow Algorithm."
      ],
      "Unit IV": [
        "Backtracking and Branch and Bound",
        "Backtracking: General method, Applications – n-queen problem, Sum of subsets problem, Graph colouring, Hamiltonian cycles.",
        "Branch and Bound: General method, Applications – Travelling salesman problem, 0/1 knapsack problem – LC branch and bound solution, FIFO branch and bound solution."
      ]
    }
  },
  {
    title: "RDBMS with SQL",
    code: "MSCTCC103",
    credit: "4",
    units: {
      "Unit I": [
        "Database Fundamentals",
        "Database definition, purpose of database.",
        "DBMS versus RDBMS.",
        "E. F. Codd’s twelve rules.",
        "Database modelling for a database – entities and attributes, Entity–Relationship (ER) model.",
        "Three levels of data abstraction.",
        "Characteristics of database.",
        "Data models, instances and schemas.",
        "Data independence.",
        "Structure of DBMS.",
        "Advantages and disadvantages of DBMS.",
        "Data dictionary.",
        "Database components.",
        "Data definition language (DDL).",
        "Data manipulation language (DML).",
        "Keys – primary keys, candidate keys, composite keys."
      ],
      "Unit II": [
        "Relational Database Concepts",
        "Generalization and aggregation.",
        "Relational data model, Network data model, Hierarchical model.",
        "Normalization.",
        "Transaction processing and concurrency control.",
        "Database recovery concepts.",
        "Definition of transaction and ACID properties.",
        "Normalization through synthesis.",
        "Functional dependencies and semantics.",
        "Synthesis approach.",
        "Synthesis algorithm.",
        "Multivalued dependencies."
      ],
      "Unit III": [
        "Concurrency, Security, and Performance",
        "Study of various concurrency control techniques.",
        "Deadlocks.",
        "Database security and authorization.",
        "Database security issues.",
        "Views.",
        "Clustering.",
        "Joins.",
        "Parallel databases.",
        "I/O parallelism.",
        "Inter-query and intra-query parallelism.",
        "Inter and intra-operation parallelism.",
        "De-normalization for performance.",
        "ACID properties."
      ],
      "Unit IV": [
        "Distributed and Relational Database Design",
        "Distributed database system.",
        "Implementation of DDL and DML with Oracle software.",
        "Insertion and retrieving records from Oracle database.",
        "Database connection with web application.",
        "Relational database design.",
        "Features of good relational designs.",
        "Decomposition using functional dependencies.",
        "Boyce–Codd normal form (BCNF) and dependency preservation."
      ]
    }
  },
  {
    title: "Cloud Computing",
    code: "MSCTCC104",
    credit: "4",
    units: {
      "Unit I": [
        "Foundations of Cloud Computing",
        "History of centralized and distributed computing.",
        "Overview of distributed computing.",
        "Cluster computing.",
        "Grid computing.",
        "Technologies for network-based systems.",
        "System models for distributed and cloud computing.",
        "Software environments for distributed systems and clouds."
      ],
      "Unit II": [
        "Cloud Computing Concepts",
        "Introduction to cloud computing.",
        "Cloud issues and challenges.",
        "Properties and characteristics.",
        "Service models.",
        "Deployment models.",
        "Cloud resources – network and API.",
        "Virtual and physical computational resources.",
        "Data storage.",
        "Virtualization concepts.",
        "Types of virtualization.",
        "Introduction to various hypervisors.",
        "High availability (HA).",
        "Disaster recovery (DR) using virtualization.",
        "Moving virtual machines."
      ],
      "Unit III": [
        "Cloud Service Models and Case Studies",
        "Service models – Infrastructure as a Service (IaaS).",
        "Resource virtualization – server, storage, network.",
        "Case studies.",
        "Platform as a Service (PaaS) – cloud platform and management.",
        "Computation and storage – case studies.",
        "Software as a Service (SaaS) – web services, Web 2.0.",
        "Web OS – case studies.",
        "Anything as a Service (XaaS)."
      ],
      "Unit IV": [
        "Cloud Security and Standards",
        "Cloud access – authentication, authorization and accounting.",
        "Cloud provenance and metadata.",
        "Cloud reliability and fault tolerance.",
        "Cloud security.",
        "Privacy, policy and compliance.",
        "Cloud federation, interoperability and standards."
      ]
    }
  },
  {
    title: "Mathematical Foundation of Computer Science",
    code: "MSCTVA106",
    credit: "2",
    units: {
      "Unit I": [
        "Logic, Sets, and Relations",
        "Functional logic.",
        "Propositional logic.",
        "Applications of propositional logic.",
        "Propositional equivalence.",
        "Predicates and quantifiers.",
        "Nested quantifiers.",
        "Rules of inference.",
        "Introduction to proofs.",
        "Resolution proof system.",
        "Predicate logic.",
        "Sets and functions.",
        "Sequences and summations.",
        "Cardinality of sets and matrices.",
        "Matrices relations and their properties.",
        "Linear transformations.",
        "Eigen values.",
        "Orthogonality.",
        "n-ary relations and their applications.",
        "Representing relations.",
        "Closures of relations.",
        "Equivalence relations.",
        "Partial orderings."
      ],
      "Unit II": [
        "Probability and Counting",
        "Probability.",
        "Probability theory.",
        "Discrete random variable.",
        "Continuous random variable.",
        "Bayes’ theorem.",
        "Expected value and variance.",
        "Moment generating function.",
        "Markov’s inequality.",
        "Chebyshev’s inequality.",
        "Geometric and binomial distributions.",
        "The tail of the binomial distribution.",
        "Advanced counting techniques.",
        "Recurrence relations.",
        "Solving linear recurrence relations.",
        "Divide-and-conquer algorithms and recurrence relations.",
        "Generating functions.",
        "Inclusion–exclusion principle.",
        "Applications of inclusion–exclusion."
      ],
      "Unit III": [
        "Graph Theory",
        "Graphs.",
        "Euler tours.",
        "Planar graphs.",
        "Hamiltonian graphs.",
        "Euler’s formula.",
        "Applications of Kuratowski’s theorem.",
        "Graph colouring.",
        "Chromatic polynomials.",
        "Trees.",
        "Weighted trees.",
        "The max-flow min-cut theorem."
      ],
      "Unit IV": [
        "Theory of Computation and Complexity",
        "Turing machines.",
        "Recursive and recursively enumerable languages.",
        "Cantor’s diagonalization theorem.",
        "Complexity classes.",
        "NP-Hard and NP-Complete problems.",
        "Cook’s theorem.",
        "NP-completeness reductions.",
        "Approximation algorithms."
      ]
    }
  }
];

async function main() {
  console.log('Seeding database with hardcoded syllabus data...');

  const semester = await prisma.semester.upsert({
    where: { number: 1 },
    update: {},
    create: { number: 1, title: 'Semester I' },
  });

  for (const courseData of SYLLABUS_DATA) {
    console.log(`Creating Paper: ${courseData.title}`);

    const paper = await prisma.paper.create({
      data: {
        title: courseData.title,
        code: courseData.code,
        credit: courseData.credit,
        semesterId: semester.id,
      },
    });

    for (const [unitTitle, topics] of Object.entries(courseData.units)) {
      const unit = await prisma.unit.create({
        data: {
          title: unitTitle,
          paperId: paper.id,
        },
      });

      for (const topicTitle of topics) {
        await prisma.topic.create({
          data: {
            title: topicTitle,
            unitId: unit.id,
          },
        });
      }
    }

    // Add Custom Unit
    console.log(`Adding Custom Unit to: ${courseData.title}`);
    await prisma.unit.create({
      data: {
        title: "Unit V: Community Topics",
        paperId: paper.id,
        isCustom: true
      }
    });
  }

  console.log('Seeding completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
