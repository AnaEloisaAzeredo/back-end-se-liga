
const express = require("express");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const app = express();
const PORT = 3000;

// Permite receber informações no formato JSON.
app.use(express.json({ limit: "20kb" }));

// Local onde os livros serão armazenados.
const pastaDados = path.join(__dirname, "dados");
const arquivoLivros = path.join(pastaDados, "livros.json");

// Cria a pasta e o arquivo caso ainda não existam.
if (!fs.existsSync(pastaDados)) {
    fs.mkdirSync(pastaDados, { recursive: true });
}

if (!fs.existsSync(arquivoLivros)) {
    fs.writeFileSync(arquivoLivros, "[]");
}

// Lê os livros salvos no arquivo.
function lerLivros() {
    const conteudo = fs.readFileSync(arquivoLivros, "utf8");
    return JSON.parse(conteudo);
}

// Salva as alterações no arquivo.
function salvarLivros(livros) {
    fs.writeFileSync(
        arquivoLivros,
        JSON.stringify(livros, null, 2)
    );
}

// Valida os dados recebidos.
function validarLivro(dados, parcial = false) {
    const camposPermitidos = ["titulo", "autor", "genero", "ano"];

    // Impede o envio de informações que não fazem parte do cadastro.
    const camposInvalidos = Object.keys(dados).filter(
        campo => !camposPermitidos.includes(campo)
    );

    if (camposInvalidos.length > 0) {
        return "Foram enviados campos não permitidos.";
    }

    if (Object.keys(dados).length === 0) {
        return "Informe pelo menos um campo.";
    }

    // No cadastro e na atualização completa, todos os campos são obrigatórios.
    if (!parcial) {
        for (const campo of camposPermitidos) {
            if (dados[campo] === undefined) {
                return `O campo ${campo} é obrigatório.`;
            }
        }
    }

    // Verifica os campos de texto.
    for (const campo of ["titulo", "autor", "genero"]) {
        if (dados[campo] !== undefined) {
            if (
                typeof dados[campo] !== "string" ||
                dados[campo].trim() === ""
            ) {
                return `O campo ${campo} deve ser um texto válido.`;
            }
        }
    }

    // Verifica se o ano é um número inteiro válido.
    if (dados.ano !== undefined) {
        if (
            !Number.isInteger(dados.ano) ||
            dados.ano < 1000 ||
            dados.ano > new Date().getFullYear()
        ) {
            return "O ano deve ser um número inteiro válido.";
        }
    }

    return null;
}

// Rota inicial da API.
app.get("/", (req, res) => {
    res.status(200).json({
        mensagem: "API da Biblioteca Escolar funcionando!"
    });
});

// GET: lista todos os livros.
app.get("/api/livros", (req, res, next) => {
    try {
        const livros = lerLivros();

        res.status(200).json({
            mensagem: "Livros encontrados.",
            total: livros.length,
            livros
        });
    } catch (erro) {
        next(erro);
    }
});

// GET: busca um livro pelo ID.
app.get("/api/livros/:id", (req, res, next) => {
    try {
        const livros = lerLivros();

        const livro = livros.find(
            item => item.id === req.params.id
        );

        if (!livro) {
            return res.status(404).json({
                erro: "Livro não encontrado."
            });
        }

        res.status(200).json(livro);
    } catch (erro) {
        next(erro);
    }
});

// POST: cadastra um novo livro.
app.post("/api/livros", (req, res, next) => {
    try {
        const erroValidacao = validarLivro(req.body);

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        const livros = lerLivros();

        const novoLivro = {
            id: randomUUID(),
            titulo: req.body.titulo.trim(),
            autor: req.body.autor.trim(),
            genero: req.body.genero.trim(),
            ano: req.body.ano
        };

        livros.push(novoLivro);
        salvarLivros(livros);

        res.status(201).json({
            mensagem: "Livro cadastrado com sucesso!",
            livro: novoLivro
        });
    } catch (erro) {
        next(erro);
    }
});

// PUT: atualiza todos os campos de um livro.
app.put("/api/livros/:id", (req, res, next) => {
    try {
        const erroValidacao = validarLivro(req.body);

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        const livros = lerLivros();

        const indice = livros.findIndex(
            item => item.id === req.params.id
        );

        if (indice === -1) {
            return res.status(404).json({
                erro: "Livro não encontrado."
            });
        }

        const livroAtualizado = {
            id: req.params.id,
            titulo: req.body.titulo.trim(),
            autor: req.body.autor.trim(),
            genero: req.body.genero.trim(),
            ano: req.body.ano
        };

        livros[indice] = livroAtualizado;
        salvarLivros(livros);

        res.status(200).json({
            mensagem: "Livro atualizado com sucesso!",
            livro: livroAtualizado
        });
    } catch (erro) {
        next(erro);
    }
});

// PATCH: atualiza somente os campos enviados.
app.patch("/api/livros/:id", (req, res, next) => {
    try {
        const erroValidacao = validarLivro(req.body, true);

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        const livros = lerLivros();

        const indice = livros.findIndex(
            item => item.id === req.params.id
        );

        if (indice === -1) {
            return res.status(404).json({
                erro: "Livro não encontrado."
            });
        }

        const dadosAtualizados = { ...req.body };

        // Remove espaços desnecessários dos textos.
        for (const campo of ["titulo", "autor", "genero"]) {
            if (dadosAtualizados[campo] !== undefined) {
                dadosAtualizados[campo] =
                    dadosAtualizados[campo].trim();
            }
        }

        livros[indice] = {
            ...livros[indice],
            ...dadosAtualizados
        };

        salvarLivros(livros);

        res.status(200).json({
            mensagem: "Informações atualizadas com sucesso!",
            livro: livros[indice]
        });
    } catch (erro) {
        next(erro);
    }
});

// DELETE: exclui um livro.
app.delete("/api/livros/:id", (req, res, next) => {
    try {
        const livros = lerLivros();

        const indice = livros.findIndex(
            item => item.id === req.params.id
        );

        if (indice === -1) {
            return res.status(404).json({
                erro: "Livro não encontrado."
            });
        }

        const livroRemovido = livros.splice(indice, 1)[0];

        salvarLivros(livros);

        res.status(200).json({
            mensagem: "Livro excluído com sucesso!",
            livro: livroRemovido
        });
    } catch (erro) {
        next(erro);
    }
});

// Responde quando uma rota não existe.
app.use((req, res) => {
    res.status(404).json({
        erro: "Rota não encontrada."
    });
});

// Tratamento geral de erros.
app.use((erro, req, res, next) => {
    console.error("Erro:", erro.message);

    // Identifica quando o JSON enviado está malformado.
    if (erro instanceof SyntaxError && erro.status === 400) {
        return res.status(400).json({
            erro: "O JSON enviado está incorreto."
        });
    }

    res.status(500).json({
        erro: "Erro interno do servidor."
    });
});

// Inicia o servidor.
app.listen(PORT, () => {
    console.log(`Servidor funcionando em http://localhost:${PORT}`);
});
