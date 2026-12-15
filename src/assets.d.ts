declare module '*.png' {
  const url: string
  export default url
}
declare module '*.wav' {
  const samples: Uint8Array
  export default samples
}
