import * as pc from 'playcanvas'

// An engine with no canvas and nothing drawn, for the tests that build meshes and render components.
export const headless = (): Readonly<{ app: pc.AppBase; device: pc.GraphicsDevice }> => {
  const canvas = { width: 4, height: 4, style: {}, addEventListener: () => {}, removeEventListener: () => {}, getBoundingClientRect: () => ({ width: 4, height: 4 }) } as unknown as HTMLCanvasElement
  const device = new pc.NullGraphicsDevice(canvas)
  const app = new pc.AppBase(canvas)
  const options = new pc.AppOptions()
  options.graphicsDevice = device
  options.componentSystems = [pc.RenderComponentSystem]
  app.init(options)
  return { app, device }
}
