/** TODO: replace with the cities query (React Query) once the API is wired. */
export const MOCK_CITIES: { id: number; name: string }[] = [
  "Armenia", "Barrancabermeja", "Barranquilla", "Bello", "Bogotá", "Bucaramanga",
  "Buenaventura", "Cali", "Cartagena", "Cartago", "Chía", "Ciénaga", "Cúcuta",
  "Dosquebradas", "Duitama", "Envigado", "Facatativá", "Florencia", "Floridablanca",
  "Fusagasugá", "Girardot", "Girón", "Ibagué", "Ipiales", "Itagüí", "Lorica",
  "Magangué", "Maicao", "Manizales", "Medellín", "Montería", "Neiva", "Palmira",
  "Pasto", "Pereira", "Piedecuesta", "Popayán", "Quibdó", "Riohacha", "Rionegro",
  "Sabanalarga", "San Andrés", "Santa Marta", "Sincelejo", "Soacha", "Sogamoso",
  "Soledad", "Tuluá", "Tumaco", "Tunja", "Turbo", "Uribia", "Valledupar",
  "Villavicencio", "Yopal", "Zipaquirá",
].map((name, index) => ({ id: index + 1, name }));
