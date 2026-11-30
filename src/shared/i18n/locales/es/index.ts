import type common from "./common";
import type nav from "./nav";
import type pairing from "./pairing";
import type sales from "./sales";
import type settings from "./settings";

/**
 * Spanish: the source every other language must match (`satisfies Messages`).
 *
 * Each namespace is required on first read, so the texts of screens never
 * opened are never built; Metro caches the module after that. A new namespace
 * gets a file per language and a getter here and in each language's index.
 */
const es = {
  get common(): typeof common {
    return require("./common").default;
  },
  get nav(): typeof nav {
    return require("./nav").default;
  },
  get pairing(): typeof pairing {
    return require("./pairing").default;
  },
  get sales(): typeof sales {
    return require("./sales").default;
  },
  get settings(): typeof settings {
    return require("./settings").default;
  },
};

export default es;

export type Messages = typeof es;
