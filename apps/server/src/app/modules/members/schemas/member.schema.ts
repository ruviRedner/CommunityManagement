import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export type MemberDocument = HydratedDocument<Member>;

@Schema({
  collection: 'members',
  timestamps: true,
  versionKey: false,
})
export class Member {
  @ApiProperty({ example: 'משה' })
  @Prop({
    required: true,
    trim: true,
  })
  firstName!: string;

  @ApiProperty({ example: 'כהן' })
  @Prop({
    required: true,
    trim: true,
  })
  lastName!: string;

  @ApiProperty({ example: '050-1234567' })
  @Prop({
    required: true,
    trim: true,
  })
  phone!: string;

  @ApiPropertyOptional({ example: 'הערה כללית' })
  @Prop({
    trim: true,
    default: '',
  })
  notes!: string;

  @Prop({ type: { _id: false, phone: String, sender: String, version: String, evidence: String, givenAt: Date, recordedAt: Date, revokedAt: Date }, select: false })
  whatsappConsent?: {
    phone: string;
    sender: string;
    version: string;
    evidence: string;
    givenAt: Date;
    recordedAt: Date;
    revokedAt?: Date;
  };

  @Prop({ type: String, select: false })
  whatsappRevision?: string;

}

export const MemberSchema = SchemaFactory.createForClass(Member);
