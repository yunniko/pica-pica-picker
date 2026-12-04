// Ready-made palettes. A palette is { id, name, colors: [{ name, hex }] }.

/**
 * @param {string} id
 * @param {string} name
 * @param {[string, string][]} list
 */
const mk = (id, name, list) => ({ id, name, colors: list.map(([n, hex]) => ({ name: n, hex })) });

export const BASIC = mk("basic", "Basic", [
  ["Ink", "#1B1B2F"],
  ["Charcoal", "#36454F"],
  ["Slate", "#708090"],
  ["Silver", "#C0C0C0"],
  ["Ivory", "#FFFFF0"],
  ["White", "#FFFFFF"],
  ["Black", "#000000"],
  ["Crimson", "#DC143C"],
  ["Tomato", "#FF6347"],
  ["Coral", "#FF7F50"],
  ["Vermilion", "#E34234"],
  ["Rust", "#B7410E"],
  ["Burnt Orange", "#CC5500"],
  ["Tangerine", "#F28500"],
  ["Amber", "#FFBF00"],
  ["Mustard", "#E1AD01"],
  ["Lemon", "#FFF44F"],
  ["Khaki", "#C3B091"],
  ["Sand", "#C2B280"],
  ["Peach", "#FFE5B4"],
  ["Chocolate", "#7B3F00"],
  ["Olive", "#808000"],
  ["Chartreuse", "#7FFF00"],
  ["Moss", "#8A9A5B"],
  ["Fern", "#4F7942"],
  ["Emerald", "#50C878"],
  ["Forest", "#228B22"],
  ["Jade", "#00A86B"],
  ["Mint", "#98FF98"],
  ["Teal", "#008080"],
  ["Turquoise", "#40E0D0"],
  ["Aqua", "#00FFFF"],
  ["Sky", "#87CEEB"],
  ["Cerulean", "#007BA7"],
  ["Azure", "#007FFF"],
  ["Cornflower", "#6495ED"],
  ["Cobalt", "#0047AB"],
  ["Navy", "#000080"],
  ["Indigo", "#4B0082"],
  ["Lavender", "#B57EDC"],
  ["Violet", "#8F00FF"],
  ["Amethyst", "#9966CC"],
  ["Plum", "#8E4585"],
  ["Magenta", "#FF00FF"],
  ["Orchid", "#DA70D6"],
  ["Rose", "#FF007F"],
  ["Blush", "#DE5D83"],
  ["Salmon", "#FA8072"],
]);

export const PICO8 = mk("pico8", "PICO-8", [
  ["Black", "#000000"],
  ["Dark Blue", "#1D2B53"],
  ["Dark Purple", "#7E2553"],
  ["Dark Green", "#008751"],
  ["Brown", "#AB5236"],
  ["Dark Grey", "#5F574F"],
  ["Light Grey", "#C2C3C7"],
  ["White", "#FFF1E8"],
  ["Red", "#FF004D"],
  ["Orange", "#FFA300"],
  ["Yellow", "#FFEC27"],
  ["Green", "#00E436"],
  ["Blue", "#29ADFF"],
  ["Lavender", "#83769C"],
  ["Pink", "#FF77A8"],
  ["Light Peach", "#FFCCAA"],
]);

export const GAMEBOY = mk("gameboy", "Game Boy", [
  ["Darkest", "#0F380F"],
  ["Dark", "#306230"],
  ["Light", "#8BAC0F"],
  ["Lightest", "#9BBC0F"],
]);

/** Used when the host passes no palettes. */
export const DEFAULT_PALETTES = [BASIC, PICO8, GAMEBOY];
