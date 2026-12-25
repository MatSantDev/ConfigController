import '@testing-library/jest-dom/vitest'

// o backup automático cria um arquivo, e o URL do Node não aceita o Blob do jsdom
URL.createObjectURL = () => 'blob:teste'
URL.revokeObjectURL = () => {}
