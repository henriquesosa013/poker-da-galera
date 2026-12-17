'use strict';

/** Colecoes do MongoDB: contas, sessoes de login e salas Ranqueadas (com a reserva de cada pessoa). */
const mongoose = require('mongoose');

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    username: { type: String, required: true },
    usernameKey: { type: String, required: true, unique: true }, // em minusculas: "Ana" e "ana" sao a mesma conta
    passwordHash: { type: String, required: true },
    avatar: { type: Number, default: 0 },
    photo: {
      data: { type: Buffer, select: false }, // so vem quando pedida (getPhoto)
      type: { type: String, default: null },
      version: { type: Number, default: 0 }, // 0 = sem foto
    },
  },
  { timestamps: true },
);

const sessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true }, // o token em si so existe no cookie
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

const roomSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    settings: { type: Schema.Types.Mixed, required: true },
    started: { type: Boolean, default: false }, // ja teve uma Ranqueada
    players: [
      {
        _id: false,
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reserve: { type: Number, required: true },
        onTable: { type: Number, required: true }, // fichas na mesa no fim da ultima mao
      },
    ],
    epoch: { type: Number, default: 1 }, // qual servidor e o dono da sala agora
    expiresAt: { type: Date, required: true, index: { expires: 0 } }, // some sozinha depois deste dia
  },
  { timestamps: true, minimize: false },
);
roomSchema.index({ 'players.userId': 1 });

/** Modelos presos a uma conexao (nao usa a conexao global do Mongoose). */
function defineModels(connection) {
  return {
    User: connection.model('User', userSchema),
    Session: connection.model('Session', sessionSchema),
    Room: connection.model('Room', roomSchema),
  };
}

module.exports = { defineModels };
