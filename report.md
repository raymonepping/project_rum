# Terraform State Resource Report

- Generated: `2025-12-17T13:48:27.826Z`
- Target dir: `/Users/raymon.epping/Documents/VSC/MacOS_Environment/tfc_ec2_controller`
- Terraform: `1.14.2`
- State: version=`4`, serial=`84`, lineage=`a4cc54fc-fdfe-c2e9-434d-5e8a9b0f22be`
- Workspace: `tfc_ec2_controller`

## Summary

- Managed resource blocks: **24**
- Managed instances: **28**

## Instances by type

| Type | Instances |
|---|---:|
| aws_route_table_association | 3 |
| aws_subnet | 3 |
| aws_vpc_security_group_ingress_rule | 3 |
| aws_security_group | 2 |
| aws_vpc_security_group_egress_rule | 2 |
| aws_ebs_volume | 1 |
| aws_iam_instance_profile | 1 |
| aws_iam_role | 1 |
| aws_iam_role_policy_attachment | 1 |
| aws_instance | 1 |
| aws_internet_gateway | 1 |
| aws_lb | 1 |
| aws_lb_listener | 1 |
| aws_lb_target_group | 1 |
| aws_lb_target_group_attachment | 1 |
| aws_route | 1 |
| aws_route_table | 1 |
| aws_route53_record | 1 |
| aws_volume_attachment | 1 |
| aws_vpc | 1 |

## Instances by provider

| Provider | Instances |
|---|---:|
| provider["registry.terraform.io/hashicorp/aws"] | 28 |

## Sample instances (top 50)

| Address | Type | Primary IDs | Tags (subset) |
|---|---|---|---|
| module.alb[0].aws_lb_listener.http | aws_lb_listener | id=arn:aws:elasticloadbalancing:eu-north-1:985539768816:listener/app/ec2-demo-alb/82f796c8f994f748/6c7ec70d03cae3d7, arn=arn:aws:elasticloadbalancing:eu-north-1:985539768816:listener/app/ec2-demo-alb/82f796c8f994f748/6c7ec70d03cae3d7 | ManagedBy=HCP Terraform |
| module.alb[0].aws_lb_target_group_attachment.instances[0] | aws_lb_target_group_attachment | id=arn:aws:elasticloadbalancing:eu-north-1:985539768816:targetgroup/ec2-demo-alb-tg/8ecf57d01a86f2be-20251217134317316600000004 |  |
| module.alb[0].aws_lb_target_group.this | aws_lb_target_group | id=arn:aws:elasticloadbalancing:eu-north-1:985539768816:targetgroup/ec2-demo-alb-tg/8ecf57d01a86f2be, arn=arn:aws:elasticloadbalancing:eu-north-1:985539768816:targetgroup/ec2-demo-alb-tg/8ecf57d01a86f2be, name=ec2-demo-alb-tg | Name=ec2-demo-alb-tg; Application=ec2-demo; Environment=dev |
| module.alb[0].aws_lb.this | aws_lb | id=arn:aws:elasticloadbalancing:eu-north-1:985539768816:loadbalancer/app/ec2-demo-alb/82f796c8f994f748, arn=arn:aws:elasticloadbalancing:eu-north-1:985539768816:loadbalancer/app/ec2-demo-alb/82f796c8f994f748, name=ec2-demo-alb, dns_name=ec2-demo-alb-384684615.eu-north-1.elb.amazonaws.com, zone_id=Z23TAZ6LKFMNIO | Name=ec2-demo-alb; Application=ec2-demo; Environment=dev |
| module.alb[0].aws_security_group.alb | aws_security_group | id=sg-04bc341edc54b6b8d, arn=arn:aws:ec2:eu-north-1:985539768816:security-group/sg-04bc341edc54b6b8d, name=ec2-demo-alb-sg | Name=ec2-demo-alb-sg; Application=ec2-demo; Environment=dev |
| module.alb[0].aws_vpc_security_group_egress_rule.alb_all_outbound | aws_vpc_security_group_egress_rule | id=sgr-0d91035ff97be16fe, arn=arn:aws:ec2:eu-north-1:985539768816:security-group-rule/sgr-0d91035ff97be16fe | ManagedBy=HCP Terraform |
| module.alb[0].aws_vpc_security_group_ingress_rule.alb_http_ingress | aws_vpc_security_group_ingress_rule | id=sgr-0c1a265ee9f722ed3, arn=arn:aws:ec2:eu-north-1:985539768816:security-group-rule/sgr-0c1a265ee9f722ed3 | ManagedBy=HCP Terraform |
| module.compute.aws_instance.web_server[0] | aws_instance | id=i-096e4c4e002404292, arn=arn:aws:ec2:eu-north-1:985539768816:instance/i-096e4c4e002404292 | Name=rhel-demo-web-server-1; Application=ec2-demo; Environment=dev |
| module.dns[0].aws_route53_record.alb[0] | aws_route53_record | id=Z08325331FB981V6E7LSO_ec2-demo.raymon-epping.sbx.hashidemos.io_A, name=ec2-demo.raymon-epping.sbx.hashidemos.io, zone_id=Z08325331FB981V6E7LSO |  |
| module.iam[0].aws_iam_instance_profile.this | aws_iam_instance_profile | id=ec2-demo-instance-profile, arn=arn:aws:iam::985539768816:instance-profile/ec2-demo-instance-profile, name=ec2-demo-instance-profile | ManagedBy=HCP Terraform |
| module.iam[0].aws_iam_role_policy_attachment.this[0] | aws_iam_role_policy_attachment | id=ec2-demo-role/arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore |  |
| module.iam[0].aws_iam_role.this | aws_iam_role | id=ec2-demo-role, arn=arn:aws:iam::985539768816:role/ec2-demo-role, name=ec2-demo-role | Application=ec2-demo; Environment=dev; Owner=Raymon_Epping |
| module.network[0].aws_security_group.this | aws_security_group | id=sg-0150d6b2f5273de2e, arn=arn:aws:ec2:eu-north-1:985539768816:security-group/sg-0150d6b2f5273de2e, name=ec2-instances-sg | Name=ec2-instances-sg; Application=ec2-demo; Environment=dev |
| module.network[0].aws_vpc_security_group_egress_rule.all_outbound | aws_vpc_security_group_egress_rule | id=sgr-0ac2728a230021f7f, arn=arn:aws:ec2:eu-north-1:985539768816:security-group-rule/sgr-0ac2728a230021f7f | Name=All Outbound Traffic; ManagedBy=HCP Terraform |
| module.network[0].aws_vpc_security_group_ingress_rule.http_ingress["0.0.0.0/0"] | aws_vpc_security_group_ingress_rule | id=sgr-052576b7020982f5a, arn=arn:aws:ec2:eu-north-1:985539768816:security-group-rule/sgr-052576b7020982f5a | Name=HTTP Access; ManagedBy=HCP Terraform |
| module.network[0].aws_vpc_security_group_ingress_rule.ssh_ingress["0.0.0.0/0"] | aws_vpc_security_group_ingress_rule | id=sgr-018dc2b8c782aecda, arn=arn:aws:ec2:eu-north-1:985539768816:security-group-rule/sgr-018dc2b8c782aecda | Name=SSH Access; ManagedBy=HCP Terraform |
| module.storage[0].aws_ebs_volume.this[0] | aws_ebs_volume | id=vol-040631d6d8a3bf973, arn=arn:aws:ec2:eu-north-1:985539768816:volume/vol-040631d6d8a3bf973 | Name=rhel-demo-data-1; Application=ec2-demo; Environment=dev |
| module.storage[0].aws_volume_attachment.this[0] | aws_volume_attachment | id=vai-3332662773 |  |
| module.vpc[0].aws_internet_gateway.this | aws_internet_gateway | id=igw-0d80d8dd1ebee6db9, arn=arn:aws:ec2:eu-north-1:985539768816:internet-gateway/igw-0d80d8dd1ebee6db9 | Name=managed-demo-igw; Application=ec2-demo; Environment=dev |
| module.vpc[0].aws_route_table_association.public[0] | aws_route_table_association | id=rtbassoc-03fc71f69f6493b41 |  |
| module.vpc[0].aws_route_table_association.public[1] | aws_route_table_association | id=rtbassoc-04c5b9589b82cd223 |  |
| module.vpc[0].aws_route_table_association.public[2] | aws_route_table_association | id=rtbassoc-08d144dff8f8a7847 |  |
| module.vpc[0].aws_route_table.public | aws_route_table | id=rtb-0e8f5bbf13607969a, arn=arn:aws:ec2:eu-north-1:985539768816:route-table/rtb-0e8f5bbf13607969a | Name=managed-public-rt; Application=ec2-demo; Environment=dev |
| module.vpc[0].aws_route.public_internet | aws_route | id=r-rtb-0e8f5bbf13607969a1080289494 |  |
| module.vpc[0].aws_subnet.public[0] | aws_subnet | id=subnet-07f61baedf3b00ce7, arn=arn:aws:ec2:eu-north-1:985539768816:subnet/subnet-07f61baedf3b00ce7 | Name=managed-public-eu-north-1a; Application=ec2-demo; Environment=dev |
| module.vpc[0].aws_subnet.public[1] | aws_subnet | id=subnet-02ff1861b90da7327, arn=arn:aws:ec2:eu-north-1:985539768816:subnet/subnet-02ff1861b90da7327 | Name=managed-public-eu-north-1b; Application=ec2-demo; Environment=dev |
| module.vpc[0].aws_subnet.public[2] | aws_subnet | id=subnet-05a23ad1cfb1ed354, arn=arn:aws:ec2:eu-north-1:985539768816:subnet/subnet-05a23ad1cfb1ed354 | Name=managed-public-eu-north-1c; Application=ec2-demo; Environment=dev |
| module.vpc[0].aws_vpc.this | aws_vpc | id=vpc-01117cff3d3b94a99, arn=arn:aws:ec2:eu-north-1:985539768816:vpc/vpc-01117cff3d3b94a99 | Name=managed-demo-vpc; Application=ec2-demo; Environment=dev |

## Notes

- Data sources are excluded by default (`--include-data false`).
- Treat exported state-derived files as sensitive.
