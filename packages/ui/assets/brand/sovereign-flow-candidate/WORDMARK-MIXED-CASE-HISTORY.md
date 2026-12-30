# Historical mixed-case candidate geometry

Superseded for candidate evaluation only. Original SVGs remain in Git history.

```ts
// Candidate geometry from approved SVG studies. No runtime default change.
export const FLOW_MARK = [
  {
    "fill": "#829A96",
    "d": "M0 54 C28 54 62 35 96 0 L96 22 C64 55 32 74 0 74 Z"
  },
  {
    "fill": "#BFC5CB",
    "d": "M0 80 C32 80 64 62 96 30 L96 50 C64 82 32 100 0 100 Z"
  },
  {
    "fill": "#788489",
    "d": "M36 100 C58 90 79 75 96 58 L96 100 Z"
  }
] as const;
export const FLOW_WORDMARK = [
  {
    "transform": "translate(0 0)",
    "d": "M0 0H4L19 24V0H24V32H19L5 9V32H0Z"
  },
  {
    "transform": "translate(29 0)",
    "d": "M22 22H5Q6 28 13 28Q17 28 20 25L22 29Q18 33 12 33Q0 33 0 20Q0 8 12 8Q23 8 23 20ZM5 18H18Q17 12 12 12Q6 12 5 18Z"
  },
  {
    "transform": "translate(57 0)",
    "d": "M0 9H5V12Q8 8 14 8Q25 8 25 20Q25 33 14 33Q8 33 5 29V42H0ZM5 20Q5 28 13 28Q20 28 20 20Q20 13 13 13Q5 13 5 20Z"
  },
  {
    "transform": "translate(86 0)",
    "d": "M5 2H10V9H18V13H10V25Q10 29 14 29H18V33H13Q5 33 5 25V13H0V9H5Z"
  },
  {
    "transform": "translate(109 0)",
    "d": "M0 0H5V32H0Z"
  },
  {
    "transform": "translate(120 0)",
    "d": "M0 0H5V5H0ZM0 9H5V32H0Z"
  },
  {
    "transform": "translate(131 0)",
    "d": "M0 9H5V23Q5 28 11 28Q17 28 17 22V9H22V32H17V29Q14 33 9 33Q0 33 0 24Z"
  },
  {
    "transform": "translate(159 0)",
    "d": "M0 9H5V12Q8 8 13 8Q19 8 22 13Q26 8 32 8Q41 8 41 18V32H36V19Q36 13 31 13Q25 13 25 20V32H20V19Q20 13 14 13Q5 13 5 20V32H0Z"
  }
] as const;
```
