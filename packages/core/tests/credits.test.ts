import { describe, expect, test } from "vite-plus/test";
import { creditKey, creditPairs, splitArtistCredit } from "../src/artists/credits.ts";

describe("splitArtistCredit", () => {
  test.each([
    ["Peso Pluma & Estevan Plazola", ["Peso Pluma", "Estevan Plazola"]],
    ["Peso Pluma\n & \nEstevan Plazola", ["Peso Pluma", "Estevan Plazola"]],
    ["JENNIE & Doechii", ["JENNIE", "Doechii"]],
    ["Jennie feat. Doechii", ["Jennie", "Doechii"]],
    ["Bad Bunny x Jhayco", ["Bad Bunny", "Jhayco"]],
    ["Peso Pluma, Tito Double P & Natanael Cano", ["Peso Pluma", "Tito Double P", "Natanael Cano"]],
    ["Nicki Minaj ft. Drake & Lil Wayne", ["Nicki Minaj", "Drake", "Lil Wayne"]],
    ["Drake & drake", ["Drake"]],
    // Real credits from the library.
    ["FUFU, Zuvi, & Reyan Quality", ["FUFU", "Zuvi", "Reyan Quality"]],
    ["Travis Scott, Playboi Carti, & Future", ["Travis Scott", "Playboi Carti", "Future"]],
    ["Future, Metro Boomin & The Weeknd", ["Future", "Metro Boomin", "The Weeknd"]],
    ["The Weeknd & Ariana Grande", ["The Weeknd", "Ariana Grande"]],
    ["ROSALÍA & The Weeknd", ["ROSALÍA", "The Weeknd"]],
    ["Selena Gomez, benny blanco & The Marías", ["Selena Gomez", "benny blanco", "The Marías"]],
    ["THE 8 & Vernon", ["THE 8", "Vernon"]],
    ["Taylor Swift, The National", ["Taylor Swift", "The National"]],
    ["Fufu & Tale$", ["Fufu", "Tale$"]],
  ])("%s is split", (credit, artists) => expect(splitArtistCredit(credit)).toEqual(artists));

  test.each([
    "Simon & Garfunkel",
    "Earth, Wind & Fire",
    "Tyler, The Creator",
    "Bob Marley & The Wailers",
    "Florence + The Machine",
    "AC/DC",
    "Marina and the Diamonds",
    "Charli XCX",
    "Radiohead",
    "Mumford & Sons",
    "Selena Gomez & the Scene",
    "Tom Petty & The Heartbreakers",
    "Cat & The Stoic",
    "Sly & The Family Stone",
    "Crosby, Stills, Nash & Young",
    "W&W",
    "&TEAM",
    "F&D",
  ])("%s stays whole", (credit) => expect(splitArtistCredit(credit)).toEqual([credit]));
});

describe("creditPairs", () => {
  test("only joint credits, once each", () => {
    const joint = "Peso Pluma & Natanael Cano";
    expect(creditPairs([joint, "Radiohead", joint])).toEqual([
      [joint, "Peso Pluma", 0],
      [joint, "Natanael Cano", 1],
    ]);
  });
});

describe("creditKey", () => {
  test("the same artists in any order share a key; a single artist has none", () => {
    expect(creditKey("Faussaire BTB & Immullvad")).toBe(creditKey("Immullvad, Faussaire BTB"));
    expect(creditKey("WeRenoi feat. Dystinct")).toBe(creditKey("Dystinct & Werenoi"));
    expect(creditKey("Simon & Garfunkel")).toBeUndefined();
    expect(creditKey("Immullvad")).toBeUndefined();
  });
});
