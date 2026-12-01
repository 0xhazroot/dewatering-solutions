variable "aws_region" {
  description = "Región de AWS para desplegar Dewatering Solutions"
  type        = string
  default     = "us-east-1"
}

variable "instance_type" {
  description = "Tamaño de la instancia EC2 (t3.small o t3.medium recomendado para Docker build)"
  type        = string
  default     = "t3.small"
}

variable "repo_url" {
  description = "Repositorio GitHub del proyecto"
  type        = string
  default     = "https://github.com/0xhazroot/dewatering-solutions.git"
}

variable "groq_api_key" {
  description = "Groq API Key para el Agente IA Transaccional"
  type        = string
  sensitive   = true
  default     = ""
}

variable "gemini_api_key" {
  description = "Google Gemini / Vertex API Key para Embeddings Vectoriales (768d) y Visión OCR"
  type        = string
  sensitive   = true
  default     = ""
}

variable "jwt_secret" {
  description = "Clave criptográfica HS256 para firma de tokens JWT y descargas"
  type        = string
  sensitive   = true
}

variable "db_host" {
  description = "Host de la base de datos PostgreSQL (por defecto el servicio Docker postgres)"
  type        = string
  default     = "postgres"
}

variable "db_port" {
  description = "Puerto de la base de datos PostgreSQL"
  type        = number
  default     = 5432
}

variable "db_user" {
  description = "Usuario de la base de datos PostgreSQL"
  type        = string
  default     = "postgres"
}

variable "db_name" {
  description = "Nombre de la base de datos"
  type        = string
  default     = "dewatering_solutions"
}

variable "db_password" {
  description = "Password de la base de datos PostgreSQL"
  type        = string
  sensitive   = true
}
