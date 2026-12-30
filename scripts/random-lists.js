// The lists that a random Agent is put together from. Add, change or remove entries freely.
//
// First names are among the most common in the USA over the last hundred years, according to
// the Social Security Administration. They are in one list, whatever the Agent's sex.

const splitWords = (text) => text.trim().split(/\s+/);

export const FIRST_NAMES = splitWords(`
  Aaron Abigail Adam Alan Albert Alexander Alexis Alice Amanda Amber Amy Andrea Andrew Angela Anna
  Anthony Arthur Ashley Austin Barbara Benjamin Beverly Brandon Brenda Brian Brittany Bruce Caleb
  Cameron Carl Carol Carolyn Catherine Charles Charlotte Cheryl Christina Christine Christopher
  Cynthia Daniel Danielle David Deborah Denise Dennis Diana Diane Donald Donna Dorothy Douglas Dylan
  Edward Elijah Elizabeth Emily Emma Eric Ethan Evelyn Frances Frank Gabriel Gary George Gerald
  Gloria Grace Gregory Hannah Harold Heather Helen Henry Isaac Isabella Jack Jacob Jacqueline James
  Janet Janice Jason Jeffrey Jennifer Jeremy Jesse Jessica Joan Jonathan Jordan Jose Joseph Joshua
  Joyce Juan Judith Julia Julie Justin Karen Katherine Kathleen Kayla Keith Kelly Kenneth Kevin
  Kimberly Kyle Larry Laura Lauren Lawrence Liam Linda Lisa Logan Lori Lucas Luke Madison Margaret
  Maria Marilyn Mark Martha Mary Mason Matthew Megan Melissa Michael Michelle Nancy Natalie Nathan
  Nicholas Nicole Noah Olivia Pamela Patricia Patrick Paul Peter Philip Rachel Randy Raymond Rebecca
  Richard Robert Roger Ronald Ruth Ryan Samantha Samuel Sandra Sarah Scott Sean Sharon Shirley Sophia
  Stephanie Stephen Susan Teresa Terry Thomas Tiffany Timothy Tyler Victoria Vincent Virginia Walter
  Wayne William Zachary
`);

export const LAST_NAMES = splitWords(`
  Adams Aguilar Alexander Allen Alvarez Anderson Andrews Armstrong Arnold Bailey Baker Banks Barnes
  Bennett Berry Bishop Black Boyd Bradley Brooks Brown Bryant Burke Burns Burton Butler Campbell
  Carpenter Carroll Carter Castillo Castro Chan Chang Chapman Chavez Chen Cohen Coleman Collins Cook
  Cooper Cox Crawford Cruz Cunningham Daniels Davis Dean Delgado Diaz Dixon Duncan Dunn Edwards
  Elliott Ellis Evans Ferguson Fernandez Fields Fisher Fleming Flores Ford Foster Fowler Fox Francis
  Freeman Garcia Gardner Garza George Gibson Gomez Gonzalez Gordon Graham Grant Gray Green Griffin
  Gutierrez Hall Hamilton Hansen Harper Harris Harrison Hart Harvey Hawkins Hayes Henderson Henry
  Hernandez Herrera Hicks Hill Hoffman Holmes Howard Howell Hudson Hughes Hunt Hunter Jackson Jacobs
  James Jenkins Jensen Jimenez Johnson Johnston Jones Jordan Kelley Kennedy Khan Kim King Knight
  Larson Lawson Le Lee Lewis Little Long Lopez Lynch Marshall Martin Martinez Mason Matthews McCoy
  McDonald Medina Mendoza Meyer Miller Mills Mitchell Montgomery Moore Morales Morgan Morris Morrison
  Murphy Murray Myers Nelson Nguyen Nichols Obrien Oliver Olson Ortiz Owens Palmer Park Parker Patel
  Patterson Payne Perez Perkins Perry Peters Peterson Phillips Pierce Porter Powell Price Ramirez
  Ramos Reed Reyes Reynolds Rice Richardson Riley Rivera Roberts Robertson Robinson Rodriguez Rogers
  Romero Rose Ross Ruiz Russell Ryan Sanchez Sanders Schmidt Schneider Scott Shaw Silva Simmons
  Simpson Singh Smith Snyder Soto Spencer Stephens Stevens Stewart Stone Sullivan Taylor Thomas
  Thompson Torres Tran Tucker Turner Vargas Vasquez Wagner Walker Wallace Walsh Wang Ward Warren
  Washington Watkins Watson Weaver Webb Weber Welch Wells West Wheeler White Williams Williamson
  Willis Wilson Wong Wood Woods Wright Yang Young
`);

// Who a Bond is to the Agent. "sameLastName" gives them the Agent's last name. An Agent never
// gets two Bonds with the same "only", such as both a spouse and a partner. The words fit any
// first name, because names are picked without looking at sex.
export const RELATIONSHIPS = [
  { label: "Spouse", sameLastName: true, only: "partner" },
  { label: "Partner", only: "partner" },
  { label: "Ex-spouse" },
  { label: "Parent", sameLastName: true },
  { label: "Child", sameLastName: true },
  { label: "Sibling", sameLastName: true },
  { label: "Grandparent", sameLastName: true },
  { label: "Cousin" },
  { label: "Best friend" },
  { label: "Childhood friend" },
  { label: "College friend" },
  { label: "Neighbor" },
  { label: "Mentor" },
  { label: "Therapist" },
  { label: "Sponsor" },
  { label: "Godchild" },
];

// Added to the list above for Agents with this profession.
export const WORK_RELATIONSHIPS = {
  Detective: [{ label: "Partner on the job" }, { label: "Old captain" }, { label: "Trusted informant" }],
  Paramedic: [{ label: "Ambulance partner" }, { label: "Emergency room nurse" }, { label: "Former patient" }],
  Journalist: [{ label: "Editor" }, { label: "Longtime source" }, { label: "Photographer" }],
  Soldier: [{ label: "Former squadmate" }, { label: "Old sergeant" }, { label: "Fallen friend's parent" }],
  "Lab Researcher": [{ label: "Lab partner" }, { label: "Former professor" }, { label: "Graduate student" }],
  "IT Specialist": [{ label: "Coworker" }, { label: "Online friend" }, { label: "Old boss" }],
};

// Used when a profession leaves the exact skill open, such as "Science (choose one)".
// The names on the left are Delta Green's.
export const SPECIALTIES = {
  Art: ["Acting", "Creative Writing", "Drawing", "Music", "Painting", "Photography", "Sculpture"],
  Craft: ["Carpentry", "Electronics", "Gunsmithing", "Locksmithing", "Mechanics", "Plumbing", "Welding"],
  ForeignLanguage: ["Arabic", "Chinese", "French", "German", "Italian", "Korean", "Portuguese", "Russian", "Spanish"],
  MilitaryScience: ["Air", "Land", "Sea"],
  Pilot: ["Airplane", "Boat", "Drone", "Helicopter"],
  Science: ["Astronomy", "Biology", "Botany", "Chemistry", "Genetics", "Geology", "Mathematics", "Physics", "Zoology"],
  Other: ["Chess", "Cooking", "Gambling", "Genealogy"],
};

// Skills that anyone could have picked up, whatever their job. By Delta Green's names.
export const EVERYDAY_SKILLS = splitWords(`
  accounting alertness athletics bureaucracy computer_science disguise dodge drive firearms first_aid
  history humint melee_weapons navigate occult persuade ride search stealth survival swim
  unarmed_combat
`);
