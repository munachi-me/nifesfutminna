/**
 * Offline mock for next/font/google during sandboxed builds where
 * fonts.googleapis.com is unreachable. Set:
 *   NEXT_FONT_GOOGLE_MOCKED_RESPONSES=$PWD/scripts/google-fonts-mock.js
 * Production builds without the env var fetch the real fonts as before.
 */
const face = (family, weight) => `
/* latin */
@font-face {
  font-family: '${family}';
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url(https://fonts.gstatic.mock/${family.toLowerCase()}-latin.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
`;

module.exports = {
  "https://fonts.googleapis.com/css2?family=Archivo:wght@100..900&display=swap": face("Archivo", "100 900"),
  "https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap": face("Manrope", "200 800"),
};
