import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import { themes as prismThemes } from "prism-react-renderer";

const config: Config = {
  title: "Royal Chronicle",
  tagline: "Every survivor has a story.",

  url: "https://sandbox-workshop.github.io",
  baseUrl: "/royal-chronicle/",

  organizationName: "SandBox-Workshop",
  projectName: "royal-chronicle",

  onBrokenLinks: "throw",

  i18n: {
    defaultLocale: "fr",
    locales: ["fr"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/",
          sidebarPath: "./sidebars.ts",
          editUrl:
            "https://github.com/SandBox-Workshop/royal-chronicle/edit/dev/website/",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      defaultMode: "dark",
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },

    navbar: {
      title: "Royal Chronicle",
      items: [
        {
          type: "docSidebar",
          sidebarId: "documentation",
          position: "left",
          label: "Documentation",
        },
        {
          href: "https://github.com/SandBox-Workshop/royal-chronicle",
          label: "GitHub",
          position: "right",
        },
      ],
    },

    footer: {
      style: "dark",
      links: [
        {
          title: "Projet",
          items: [
            {
              label: "GitHub",
              href: "https://github.com/SandBox-Workshop/royal-chronicle",
            },
            {
              label: "Issues",
              href: "https://github.com/SandBox-Workshop/royal-chronicle/issues",
            },
          ],
        },
        {
          title: "SandBox Workshop",
          items: [
            {
              label: "Site officiel",
              href: "https://sandbox-workshop.github.io",
            },
          ],
        },
      ],
      copyright: `Royal Chronicle — SandBox Workshop © ${new Date().getFullYear()}`,
    },

    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
