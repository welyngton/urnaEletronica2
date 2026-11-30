/** Erro de regra de negócio: mensagem segura para exibir ao usuário. */
export class ErroNegocio extends Error {
  constructor(
    mensagem: string,
    public codigo = "NEGOCIO",
  ) {
    super(mensagem);
    this.name = "ErroNegocio";
  }
}
export const erro = (m: string, codigo?: string): never => {
  throw new ErroNegocio(m, codigo);
};
