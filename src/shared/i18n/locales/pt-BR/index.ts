import type { Messages } from "../es";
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

/** Lazy namespaces, as in `../es/index.ts`. */
const ptBR = {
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
} satisfies Messages;

export default ptBR;
