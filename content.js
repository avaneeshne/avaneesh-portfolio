/* =====================================================================
   CONTENT FILE: the only file you need to edit.

   HOW TO EDIT SAFELY
   1. Change only the text between quote marks, like "this text".
   2. Leave every comma , bracket [ ] and brace { } exactly where it is.
   3. To add an item (a school, project or skill): copy one whole { ... },
      block, paste it right after, then change the text inside.
   4. Don't put a plain quote mark inside your text. Use ' instead.
   ===================================================================== */
window.CONTENT = {
  siteTitle: "Avaneesh's Cozy Corner",
  name: "N. Avaneesh",
  greeting: "Hey there. This is Avaneesh.",
  tagline: "Pull up a chair and look around.",

  // ABOUT (shown in the side card inside the Common Room)
  about: [
    "ADD: write a short paragraph about yourself here.",
    "ADD: a second short paragraph, or delete this line (keep commas tidy)."
  ],

  // EDUCATION
  education: [
    { school: "ADD: School or university", degree: "ADD: Degree or course", years: "20XX - 20XX", note: "ADD: anything you want to mention" },
    { school: "ADD: Earlier school", degree: "ADD: Course", years: "20XX - 20XX", note: "" }
  ],

  // SKILLS
  skills: ["ADD skill", "ADD skill", "ADD skill"],

  // PROJECTS (Each project becomes an interactive book spine on the Bookshelf!)
  projects: [
    { title: "Project One", description: "ADD: what it is, in a sentence or two.", link: "", tags: ["C", "Hardware"] },
    { title: "Project Two", description: "ADD: what it is.", link: "https://github.com/", tags: ["Web"] },
    { title: "Project Three", description: "ADD: another build or experiment.", link: "", tags: ["Robotics"] }
  ],

  // LINKS
  links: [
    { label: "GitHub", url: "https://github.com/" }
  ],

  // HOBBIES & NOTES (Shown on the notepad sheet when zooming into the Messy Desk)
  extraPages: [
    {
      id: "hobbies",
      title: "Hobbies & Desk Notes",
      text: [
        "• Tinkering with microcontrollers & little desk robots",
        "• Late-night coding with lo-fi beats",
        "• Stargazing, astronomy outreach & sandbox building"
      ]
    }
  ]
};