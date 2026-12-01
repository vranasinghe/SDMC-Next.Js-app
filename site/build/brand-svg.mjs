// Map the old temporary artwork palette to the client's letterhead palette.
// Source SVGs remain intact; the built site receives the active brand colours.
export function brandSvg(source, colors) {
  const replacements = {
    '#12316b': colors.navy, '#0b1f47': colors['navy-deep'],
    '#1769c2': colors.blue, '#b82d32': colors.red,
    '#97242a': colors['red-dark'], '#c6a15b': colors.cyan, '#e8c98a': colors.cyan,
  };
  return source.replace(/#[0-9a-f]{6}\b/gi, value => replacements[value.toLowerCase()] || value);
}

export function brandCss(source, colors) {
  // Photography is rendered through <picture>. These inherited CSS image URLs
  // are decorative raster textures baked in the obsolete navy/gold palette.
  return brandSvg(source, colors).replace(/url\(\s*["']?(?:\.\.\/)+images\/[^)]+\)/gi, 'none');
}
