import { PartialType, PickType } from '@nestjs/swagger';
import { CreateReviewDto } from './create-review.dto';

/** Only rating and comment can be edited; the target never changes. */
export class UpdateReviewDto extends PartialType(PickType(CreateReviewDto, ['rating', 'comment'] as const)) {}
