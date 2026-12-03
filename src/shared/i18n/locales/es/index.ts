import type access from "./access";
import type cash from "./cash";
import type collections from "./collections";
import type common from "./common";
import type customers from "./customers";
import type geolocation from "./geolocation";
import type home from "./home";
import type identity from "./identity";
import type nav from "./nav";
import type notifications from "./notifications";
import type operations from "./operations";
import type pairing from "./pairing";
import type sales from "./sales";
import type settings from "./settings";
import type sync from "./sync";

/**
 * Spanish: the source every other language must match (`satisfies Messages`).
 *
 * Each namespace is required on first read, so the texts of screens never
 * opened are never built; Metro caches the module after that. A new namespace
 * gets a file per language and a getter here and in each language's index.
 */
const es = {
  get access(): typeof access {
    return require("./access").default;
  },
  get cash(): typeof cash {
    return require("./cash").default;
  },
  get collections(): typeof collections {
    return require("./collections").default;
  },
  get common(): typeof common {
    return require("./common").default;
  },
  get customers(): typeof customers {
    return require("./customers").default;
  },
  get geolocation(): typeof geolocation {
    return require("./geolocation").default;
  },
  get home(): typeof home {
    return require("./home").default;
  },
  get identity(): typeof identity {
    return require("./identity").default;
  },
  get nav(): typeof nav {
    return require("./nav").default;
  },
  get notifications(): typeof notifications {
    return require("./notifications").default;
  },
  get operations(): typeof operations {
    return require("./operations").default;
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
  get sync(): typeof sync {
    return require("./sync").default;
  },
};

export default es;

export type Messages = typeof es;
