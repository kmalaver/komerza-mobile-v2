import type es from "../es/settings";

export default {
  more: {
    myProfile: "Meu perfil",
    logout: "Sair",
  },
  help: {
    contact: "Fale conosco",
  },
  about: {
    version: "Versão",
    unit: "Unidade",
  },
  profile: {
    personalData: "Dados pessoais",
    document: "Documento",
    phone: "Celular",
    email: "E-mail",
    changePassword: "Alterar senha",
  },
  changePassword: {
    hint: "Digite sua senha atual e defina uma nova",
    current: "Senha atual",
    new: "Nova senha",
    confirm: "Confirmar senha",
    continue: "Continuar",
    submit: "Alterar senha",
    currentRequired: "A senha atual é obrigatória.",
    newRequired: "A nova senha é obrigatória.",
    confirmRequired: "Confirme a senha.",
    length: "Deve ter 4 dígitos.",
    wrongCurrent: "A senha atual está incorreta.",
    mismatch: "As senhas não coincidem.",
    sameAsCurrent: "A nova senha não pode ser igual à atual.",
    failed: "Não foi possível atualizar a senha. Tente novamente.",
    done: "A senha foi atualizada com sucesso.",
  },
  language: {
    title: "Idioma",
    system: "Idioma do telefone",
    systemHint: "Usa o idioma configurado no telefone.",
  },
  haptics: {
    title: "Vibração",
    label: "Vibrar ao usar o app",
    hint: "Ao escolher uma opção, salvar ou quando algo falha.",
  },
} satisfies typeof es;
