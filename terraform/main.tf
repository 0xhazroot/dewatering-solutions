# ============================================================================
# Dewatering Solutions Platform — Infraestructura como Código (Terraform AWS)
# Despliega EC2 Ubuntu 24.04 + S3 + IAM Instance Profile + SG + Docker Compose
# ============================================================================

terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_caller_identity" "current" {}

# 1. Buscar automáticamente la última imagen oficial de Ubuntu 24.04 LTS en AWS
data "aws_ami" "ubuntu_24_04" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

# 2. Almacenamiento Cloud Privado Amazon S3 (Manuales IA RAG, Dossieres y Adjuntos)
resource "aws_s3_bucket" "documents" {
  bucket = "dewatering-solutions-docs-${data.aws_caller_identity.current.account_id}"

  tags = {
    Name    = "dewatering-solutions-documents"
    Project = "DewateringSolutions"
  }
}

resource "aws_s3_bucket_public_access_block" "documents_private" {
  bucket = aws_s3_bucket.documents.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "documents_sse" {
  bucket = aws_s3_bucket.documents.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# 3. Rol IAM e Instance Profile Zero-Credential para que EC2 acceda a S3 vía IMDSv2
resource "aws_iam_role" "ec2_s3_role" {
  name = "dewatering-ec2-s3-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ec2.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Project = "DewateringSolutions"
  }
}

resource "aws_iam_role_policy" "ec2_s3_policy" {
  name = "dewatering-ec2-s3-access"
  role = aws_iam_role.ec2_s3_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "BucketListAccess"
        Effect = "Allow"
        Action = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = [aws_s3_bucket.documents.arn]
      },
      {
        Sid    = "ObjectReadWriteAccess"
        Effect = "Allow"
        Action = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
        Resource = ["${aws_s3_bucket.documents.arn}/*"]
      }
    ]
  })
}

resource "aws_iam_instance_profile" "ec2_s3_profile" {
  name = "dewatering-ec2-s3-profile"
  role = aws_iam_role.ec2_s3_role.name
}

# 4. Firewall (Security Group) Zero-Trust: solo puertos Web (80, 443, 8080) y SSH (22)
# El puerto 3000 del backend y 5432 de PostgreSQL permanecen aislados en Docker Bridge
resource "aws_security_group" "dewatering_sg" {
  name        = "dewatering-solutions-sg"
  description = "Security Group para Dewatering Solutions Platform (Frontend Nginx + Backend Express)"

  ingress {
    description = "SSH Access"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTP Web Traffic (Nginx Reverse Proxy)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS Web Traffic"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "Puerto alternativo Frontend (8080)"
    from_port   = 8080
    to_port     = 8080
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Salida libre a Internet (AWS S3 + Motores IA + Docker Hub)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name    = "dewatering-solutions-sg"
    Project = "DewateringSolutions"
  }
}

# 5. Llave SSH para acceso al servidor
resource "aws_key_pair" "deployer" {
  key_name   = "dewatering-deployer-key"
  public_key = file("${path.module}/id_rsa_aws.pub")
}

# 6. Instancia EC2 con aprovisionamiento automático de Docker Compose + PostgreSQL 16 (pgvector)
resource "aws_instance" "dewatering_server" {
  ami                         = data.aws_ami.ubuntu_24_04.id
  instance_type               = var.instance_type
  key_name                    = aws_key_pair.deployer.key_name
  vpc_security_group_ids      = [aws_security_group.dewatering_sg.id]
  iam_instance_profile        = aws_iam_instance_profile.ec2_s3_profile.name
  associate_public_ip_address = true

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  user_data = <<-EOF
              #!/bin/bash
              set -e
              exec > /var/log/user-data.log 2>&1

              echo "=== INICIANDO INSTALACIÓN DEWATERING SOLUTIONS ==="
              export DEBIAN_FRONTEND=noninteractive

              apt-get update -y
              apt-get install -y docker.io docker-compose-v2 git curl

              systemctl enable --now docker
              usermod -aG docker ubuntu

              cd /home/ubuntu
              git clone ${var.repo_url} dewatering-platform
              cd /home/ubuntu/dewatering-platform

              cat << ENVEOF > backend/.env
DB_HOST=${var.db_host}
DB_PORT=${var.db_port}
DB_USER=${var.db_user}
DB_PASSWORD=${var.db_password}
DB_NAME=${var.db_name}
DB_SSL=false
JWT_SECRET=${var.jwt_secret}
PORT=3000
NODE_ENV=production
AWS_REGION=${var.aws_region}
AWS_S3_BUCKET=${aws_s3_bucket.documents.bucket}
WHATSAPP_NUMBER=51956710062
GROQ_API_KEY=${var.groq_api_key}
GROQ_MODEL=openai/gpt-oss-120b
CHAT_PRIVATE_PROVIDERS=true
GEMINI_API_KEY=${var.gemini_api_key}
ENVEOF

              chown -R ubuntu:ubuntu /home/ubuntu/dewatering-platform

              docker compose --env-file backend/.env -f docker/docker-compose.yml up -d --build
              docker exec dewatering_solutions_backend npm run db:migrate
              docker exec dewatering_solutions_backend npm run db:seed

              echo "=== DEWATERING SOLUTIONS DESPLEGADO CON ÉXITO ==="
              EOF

  lifecycle {
    ignore_changes = [ami, user_data]
  }

  tags = {
    Name    = "dewatering-platform-prod"
    Project = "DewateringSolutions"
  }
}

# 7. Políticas administradas de Amazon CloudFront (HTTPS Edge + API sin caché)
data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_origin_request_policy" "all_viewer" {
  name = "Managed-AllViewer"
}

# 8. Distribución Amazon CloudFront (Certificado SSL/TLS válido en https://*.cloudfront.net)
resource "aws_cloudfront_distribution" "cdn" {
  enabled             = true
  is_ipv6_enabled     = true
  comment             = "Dewatering Solutions Platform HTTPS CDN + API Proxy"
  default_root_object = "index.html"
  price_class         = "PriceClass_100"

  origin {
    domain_name = aws_instance.dewatering_server.public_dns
    origin_id   = "dewatering-ec2-origin"

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "http-only"
      origin_ssl_protocols   = ["TLSv1.2"]
      origin_read_timeout    = 60
      origin_keepalive_timeout = 60
    }
  }

  # Tráfico de API REST (/api/*): nunca cachear y reenviar Authorization / Query / Body completo
  ordered_cache_behavior {
    path_pattern             = "/api/*"
    allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods           = ["GET", "HEAD"]
    target_origin_id         = "dewatering-ec2-origin"
    viewer_protocol_policy   = "redirect-to-https"
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer.id
  }

  # Activos compilados con hash de Vite (/assets/*): caché optimizada en Edge
  ordered_cache_behavior {
    path_pattern           = "/assets/*"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    target_origin_id       = "dewatering-ec2-origin"
    viewer_protocol_policy = "redirect-to-https"
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.caching_optimized.id
  }

  # Resto del tráfico SPA (/ y rutas React Router): HTTPS forzado sin caché obsoleta
  default_cache_behavior {
    allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods           = ["GET", "HEAD"]
    target_origin_id         = "dewatering-ec2-origin"
    viewer_protocol_policy   = "redirect-to-https"
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }

  tags = {
    Name    = "dewatering-solutions-https-cdn"
    Project = "DewateringSolutions"
  }
}
