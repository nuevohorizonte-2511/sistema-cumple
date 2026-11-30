import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from './App'
import { AuthProvider } from './lib/auth'

function renderizar(ruta: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[ruta]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('renderizado de la aplicación', () => {
  it('muestra el formulario de acceso en /login', () => {
    const html = renderizar('/login')
    expect(html).toContain('Acceso administrativo')
    expect(html).toContain('IASD Nuevo Horizonte')
    expect(html).toContain('name="usuario"')
    expect(html).toContain('name="password"')
  })

  it('no filtra datos personales en el HTML del login', () => {
    const html = renderizar('/login')
    expect(html).not.toMatch(/BDAY-/)
    expect(html).not.toContain('Quispe')
  })
})
