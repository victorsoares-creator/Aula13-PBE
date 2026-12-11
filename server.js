// ============================================================================
// AULA 13 - PROGRAMAÇÃO BACK-END I: INTEGRAÇÃO EXPRESS + SUPABASE
// ALUNO 32 | TEMA: Hackathon & Projetos SENAI (Equipes)
// Ciclo Final do CRUD: UPDATE (PUT / PATCH) e DELETE com Precisão Cirúrgica
// ============================================================================

const express = require('express');
const cors = require('cors');
const supabase = require('./supabaseClient');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares essenciais para interpretar JSON no req.body
app.use(cors());
app.use(express.json());

// ----------------------------------------------------------------------------
// [R] READ - Listar todas as equipes cadastradas
// ----------------------------------------------------------------------------
app.get('/api/equipes', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('equipes')
      .select('*')
      .order('id', { ascending: true });

    if (error) return res.status(400).json({ erro: error.message });

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ erro: 'Falha interna ao buscar equipes.' });
  }
});

// ----------------------------------------------------------------------------
// [C] CREATE - Cadastrar uma nova equipe no Hackathon
// ----------------------------------------------------------------------------
app.post('/api/equipes', async (req, res) => {
  try {
    const { nome_equipe, projeto, pontuacao, classificada } = req.body;

    if (!nome_equipe || !projeto) {
      return res.status(400).json({
        erro: 'Campos obrigatórios: nome_equipe e projeto.'
      });
    }

    const { data, error } = await supabase
      .from('equipes')
      .insert([
        {
          nome_equipe,
          projeto,
          pontuacao: pontuacao !== undefined ? pontuacao : 0,
          classificada: classificada !== undefined ? classificada : false
        }
      ])
      .select();

    if (error) return res.status(400).json({ erro: error.message });

    return res.status(201).json({
      mensagem: 'Equipe cadastrada com sucesso!',
      equipe: data[0]
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Falha interna ao cadastrar equipe.' });
  }
});

// ----------------------------------------------------------------------------
// [U] UPDATE TOTAL (PUT) - Substitui todos os dados da equipe pelo ID
// ----------------------------------------------------------------------------
app.put('/api/equipes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nome_equipe, projeto, pontuacao, classificada } = req.body;

    // 1. Validação do ID numérico e campos obrigatórios do PUT
    if (isNaN(Number(id))) {
      return res.status(400).json({ erro: 'O ID informado na URL deve ser numérico.' });
    }
    if (!nome_equipe || !projeto || pontuacao === undefined || typeof classificada !== 'boolean') {
      return res.status(400).json({
        erro: 'No método PUT, envie todos os campos: nome_equipe, projeto, pontuacao e classificada (booleano).'
      });
    }

    // 2. Execução com .eq('id', id) + .select()
    const { data, error } = await supabase
      .from('equipes')
      .update({
        nome_equipe,
        projeto,
        pontuacao,
        classificada
      })
      .eq('id', id) // TRAVA DE SEGURANÇA OBRIGATÓRIA!
      .select();

    if (error) return res.status(400).json({ erro: error.message });

    // 3. Verifica se o registro existia
    if (data.length === 0) {
      return res.status(404).json({
        erro: `Equipe com ID ${id} não encontrada para atualização!`
      });
    }

    return res.status(200).json({
      mensagem: 'Equipe atualizada por completo (PUT)!',
      equipe: data[0]
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno no servidor.' });
  }
});

// ----------------------------------------------------------------------------
// [U] UPDATE PARCIAL (PATCH) - Atualiza pontuação e/ou classificação da banca
// Ex. JSON Body: { "pontuacao": 96.5, "classificada": true }
// ----------------------------------------------------------------------------
app.patch('/api/equipes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const camposParaAtualizar = req.body;

    if (isNaN(Number(id))) {
      return res.status(400).json({ erro: 'ID inválido. Informe um número válido na URL.' });
    }
    if (!camposParaAtualizar || Object.keys(camposParaAtualizar).length === 0) {
      return res.status(400).json({ erro: 'Envie ao menos um campo no corpo da requisição.' });
    }

    const { data, error } = await supabase
      .from('equipes')
      .update(camposParaAtualizar)
      .eq('id', id) // TRAVA DE SEGURANÇA OBRIGATÓRIA!
      .select();

    if (error) return res.status(400).json({ erro: error.message });

    if (data.length === 0) {
      return res.status(404).json({ erro: `Equipe com ID ${id} não encontrada.` });
    }

    return res.status(200).json({
      mensagem: 'Avaliação da equipe atualizada com sucesso (PATCH)!',
      equipe: data[0]
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno no servidor.' });
  }
});

// ----------------------------------------------------------------------------
// [D] DELETE CIRÚRGICO - Remove equipe que desistiu antes da apresentação final
// ----------------------------------------------------------------------------
app.delete('/api/equipes/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (isNaN(Number(id))) {
      return res.status(400).json({ erro: 'O ID deve ser um número válido.' });
    }

    const { data, error } = await supabase
      .from('equipes')
      .delete()
      .eq('id', id) // TRAVA DE SEGURANÇA OBRIGATÓRIA!
      .select();

    if (error) return res.status(400).json({ erro: error.message });

    if (data.length === 0) {
      return res.status(404).json({
        erro: `Equipe com ID ${id} não encontrada para exclusão!`
      });
    }

    return res.status(200).json({
      mensagem: 'Equipe removida por desistência antes da apresentação final!',
      equipe_removida: data[0]
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Falha interna ao excluir equipe.' });
  }
});

// ----------------------------------------------------------------------------
// [D-SOFT] BÔNUS ARQUITETURAL: DESCLASSIFICAR / ARQUIVAR EQUIPE
// Preserva o registro histórico sem apagar da tabela
// ----------------------------------------------------------------------------
app.patch('/api/equipes/:id/desclassificar', async (req, res) => {
  try {
    const { id } = req.params;

    if (isNaN(Number(id))) {
      return res.status(400).json({ erro: 'O ID deve ser um número válido.' });
    }

    const { data, error } = await supabase
      .from('equipes')
      .update({ classificada: false })
      .eq('id', id) // TRAVA DE SEGURANÇA OBRIGATÓRIA!
      .select();

    if (error) return res.status(400).json({ erro: error.message });
    if (data.length === 0) {
      return res.status(404).json({ erro: `Equipe com ID ${id} não encontrada.` });
    }

    return res.status(200).json({
      mensagem: 'Classificação da equipe removida com sucesso!',
      equipe: data[0]
    });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno ao atualizar classificação.' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
