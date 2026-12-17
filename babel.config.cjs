// Usado apenas pelo Jest (babel-jest). O Vite compila o cliente por conta propria.
module.exports = {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
};
