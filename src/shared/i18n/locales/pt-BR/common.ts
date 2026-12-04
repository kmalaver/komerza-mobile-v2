import { isOne } from "../../plural";
import type es from "../es/common";

export default {
  actions: {
    save: "Salvar",
    cancel: "Cancelar",
    done: "Concluído",
    clear: "Limpar",
    search: "Buscar",
    accept: "Aceitar",
    close: "Fechar",
    back: "Voltar",
    showPassword: "Mostrar senha",
    hidePassword: "Ocultar senha",
  },
  form: {
    optional: "(opcional)",
    saveFailed: "Não foi possível salvar.",
    discardTitle: "Descartar as alterações?",
    discardMessage: "As informações que você inseriu serão perdidas.",
    discard: "Descartar",
    keepEditing: "Continuar editando",
  },
  select: {
    placeholder: "Selecionar…",
    empty: "Nenhuma opção disponível.",
    noResults: (query: string) => `Nenhum resultado para “${query}”.`,
  },
  photos: {
    attach: "Anexar foto",
    library: "Galeria",
    camera: "Câmera",
    remove: (n: number) => `Excluir foto ${n}`,
    photo: (n: number) => `Foto ${n}`,
    limit: (max: number) => `Você pode anexar até ${max} fotos.`,
    cameraDenied: "Permita o acesso à câmera nos ajustes do celular para tirar fotos.",
    openSettings: "Abrir ajustes",
    failed: (count: number) =>
      isOne("pt-BR", count)
        ? `Não foi possível carregar ${count} foto. Tente novamente.`
        : `Não foi possível carregar ${count} fotos. Tente novamente.`,
    view: (n: number) => `Ver foto ${n}`,
    position: (n: number, total: number) => `${n} / ${total}`,
  },
  datePicker: {
    placeholder: "Selecione uma data",
  },
  errors: {
    network: "Não foi possível conectar ao servidor. Verifique sua conexão.",
    generic: "Ocorreu um erro. Tente novamente.",
    requiresConnection: "Você precisa de conexão com a internet para isso.",
  },
  crash: {
    title: "Algo deu errado",
    message: "Não foi possível mostrar esta tela. Tente novamente; se continuar, feche e abra o app de novo.",
    retry: "Tentar novamente",
  },
  frequency: {
    daily: "Diária",
    weekly: "Semanal",
    biweekly: "Quinzenal",
    monthly: "Mensal",
  },
} satisfies typeof es;
