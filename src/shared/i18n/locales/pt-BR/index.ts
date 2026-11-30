import type { Messages } from "../es";
import type common from "./common";
import type nav from "./nav";
import type pairing from "./pairing";
import type sales from "./sales";
import type settings from "./settings";

/** Lazy namespaces, as in `../es/index.ts`. */
const ptBR = {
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
} satisfies Messages;

export default ptBR;
