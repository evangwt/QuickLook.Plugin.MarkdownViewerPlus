# Mermaid Diagram Test

## Flowchart (Standard)

```mermaid
graph TD
    A[Start] --> B[Process]
    B --> C{Decision}
    C -->|Yes| D[Action 1]
    C -->|No| E[Action 2]
    D --> F[End]
    E --> F
```

## Sequence Diagram

```mermaid
sequenceDiagram
    participant User
    participant System
    User->>System: Request
    System-->>User: Response
```

## Pie Chart

```mermaid
pie showData
    title Market Share
    "A" : 45
    "B" : 30
    "C" : 25
```

## Gantt Chart

```mermaid
gantt
    title Project Schedule
    dateFormat  YYYY-MM-DD
    section Phase1
    Task A :a1, 2024-01-01, 30d
    Task B :a2, after a1, 20d
    section Phase2
    Task C :a3, after a2, 25d
```

## Class Diagram

```mermaid
classDiagram
    class Animal {
        +String name
        +int age
        +makeSound()
    }
    class Dog {
        +String breed
        +bark()
    }
    Animal <|-- Dog
```

## State Diagram

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Processing : Start
    Processing --> Complete : Finish
    Complete --> [*]
```

## ER Diagram

```erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ LINE_ITEM : contains
    PRODUCT ||--o{ LINE_ITEM : "is used in"
```

## Git Graph

```gitGraph
    commit
    branch develop
    checkout develop
    commit
    commit
    checkout main
    merge develop
    commit
```

## Timeline

```mermaid
timeline
    title Project History
    2024-01 : Initial Design
    2024-02 : Development Start
    2024-03 : First Release
    2024-04 : User Testing
```

## Mindmap

```mermaid
mindmap
  root((Project))
    Requirements
      Functional
      Non-Functional
    Design
      Architecture
      UI/UX
    Implementation
      Frontend
      Backend
```