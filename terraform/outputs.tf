output "public_ip" {
  description = "IP Pública del servidor AWS EC2"
  value       = aws_instance.dewatering_server.public_ip
}

output "application_url" {
  description = "URL HTTP directa de la instancia EC2"
  value       = "http://${aws_instance.dewatering_server.public_ip}"
}

output "https_url" {
  description = "URL HTTPS segura con certificado SSL/TLS de Amazon CloudFront"
  value       = "https://${aws_cloudfront_distribution.cdn.domain_name}"
}

output "https_api_health_url" {
  description = "URL HTTPS de verificación de salud de la API"
  value       = "https://${aws_cloudfront_distribution.cdn.domain_name}/api/health"
}

output "api_health_url" {
  description = "URL de verificación de salud de la API"
  value       = "http://${aws_instance.dewatering_server.public_ip}/api/health"
}

output "s3_bucket_name" {
  description = "Bucket privado Amazon S3 para manuales RAG, fichas y dossieres ISO 9001"
  value       = aws_s3_bucket.documents.bucket
}

output "ssh_command" {
  description = "Comando para conectarse por SSH al servidor EC2"
  value       = "ssh -i id_rsa_aws ubuntu@${aws_instance.dewatering_server.public_ip}"
}
