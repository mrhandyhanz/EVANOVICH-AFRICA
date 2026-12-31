const path = require("node:path");

const imageManifest = require("./src/data/image-manifest.json");

// The site can be served from the domain root ("/") or from a sub-path such as
// a GitHub Pages project site ("/EVANOVICH-AFRICA/"). Set BASE_PATH at build time.
function normalizeBase(value) {
  let base = String(value || "/").trim();
  if (!base.startsWith("/")) base = "/" + base;
  if (!base.endsWith("/")) base += "/";
  return base.replace(/\/{2,}/g, "/");
}

const basePath = normalizeBase(process.env.BASE_PATH);

module.exports = function (eleventyConfig) {
  // Nunjucks macros cannot see data files, so the manifest is a global.
  eleventyConfig.addNunjucksGlobal("imageManifest", imageManifest);

  // Prefix every internal URL and asset path with the site base path.
  // Usage: href="{{ url('/about/') }}"
  eleventyConfig.addNunjucksGlobal("url", (target) => {
    const value = String(target || "");
    if (!value.startsWith("/")) return value;
    return basePath + value.replace(/^\/+/, "");
  });
  eleventyConfig.addNunjucksGlobal("basePath", basePath);

  // Copy static assets. Source photographs in src/assets/images/original are
  // deliberately not copied: only the optimized variants reach the site.
  eleventyConfig.addPassthroughCopy({ "src/assets/css": "assets/css" });
  eleventyConfig.addPassthroughCopy({ "src/assets/js": "assets/js" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/photo": "assets/images/photo" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/logo.png": "assets/images/logo.png" });
  eleventyConfig.addPassthroughCopy({
    "src/assets/images/favicon-32.png": "assets/images/favicon-32.png",
    "src/assets/images/favicon-48.png": "assets/images/favicon-48.png",
    "src/assets/images/favicon-180.png": "assets/images/favicon-180.png",
    "src/assets/images/favicon-192.png": "assets/images/favicon-192.png",
    "src/assets/images/favicon-512.png": "assets/images/favicon-512.png",
  });

  // Dates in a stable, human format.
  eleventyConfig.addFilter("readableDate", (date) => {
    if (!date) return "";
    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  });

  // Used by the header to mark the current page in the navigation.
  eleventyConfig.addFilter("isActive", (pageUrl, itemUrl) => {
    if (!pageUrl) return false;
    if (pageUrl === itemUrl) return true;
    return itemUrl !== "/" && pageUrl.startsWith(itemUrl);
  });

  // Sitemap: only real pages (URLs with a trailing slash).
  eleventyConfig.addFilter("sitemapPages", (items) =>
    items.filter((item) => item.url && item.url.endsWith("/"))
  );

  // ISO date for the sitemap.
  eleventyConfig.addFilter("isoDate", (date) => new Date(date).toISOString().slice(0, 10));

  eleventyConfig.addShortcode("year", () => String(new Date().getFullYear()));

  return {
    dir: {
      input: "src/pages",
      includes: "../_includes",
      data: "../data",
      output: "_site",
    },
    templateFormats: ["njk", "md", "html"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    pathPrefix: "/",
  };
};
